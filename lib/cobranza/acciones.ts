import type { Factura, Hito, Recordatorio, TipoCliente } from "@/lib/cobranza/modelo";
import { planificarRecordatorios } from "@/lib/cobranza/reglas";
import {
  agregarEvento,
  guardarFactura,
  listarFacturas,
  marcarPagada,
  obtenerFactura,
} from "@/lib/db";
import { leerAjustes } from "@/lib/ajustes";
import { appEnv } from "@/lib/env";
import { enviarMensaje } from "@/lib/mensajero";
import { esOrganismoPublico, listarFacturasEmitidas } from "@/lib/openfactura";
import { consultarCobro, crearCobro } from "@/lib/payku";
import { adjuntarLinkDePago, redactarRecordatorio } from "@/lib/redactor";

export type NuevaFactura = {
  folio: string;
  cliente: { nombre: string; tipo: TipoCliente };
  monto: number;
  emitidaEl: string;
};

export type Reloj = {
  hoy: string;
  ahora: string;
};

export function relojDe(hoy: string): Reloj {
  return { hoy, ahora: `${hoy}T${new Date().toISOString().slice("YYYY-MM-DDT".length)}` };
}

export function fechaDeHoy(): string {
  return new Date().toISOString().slice(0, "YYYY-MM-DD".length);
}

export type ResumenDePagos = {
  pagadas: string[];
  fallidos: { facturaId: string; error: string }[];
};

export type ResumenTick = {
  pagadas: string[];
  enviados: Recordatorio[];
  fallidos: { facturaId: string; error: string }[];
};

export function idDeFactura(folio: string): string {
  return `factura-${folio}`;
}

export async function registrarFactura(nueva: NuevaFactura, ahora: string): Promise<string> {
  const id = idDeFactura(nueva.folio);
  if (await obtenerFactura(id)) {
    throw new Error(`Ya existe una factura con folio ${nueva.folio}`);
  }

  const cobro = await crearCobro({
    email: (await leerAjustes()).clienteEmail,
    orden: id,
    descripcion: `Factura N° ${nueva.folio} de ${nueva.cliente.nombre}`,
    monto: nueva.monto,
    ...urlsDePayku(id),
  });

  const factura: Factura = {
    ...nueva,
    id,
    estado: "en_cobro_automatico",
    paykuId: cobro.id,
    urlPago: cobro.urlPago,
    historial: [],
  };
  await guardarFactura(factura);
  await enviarRecordatorioAutomatico(factura, "ingreso", ahora).catch((error: unknown) => {
    throw new Error(
      `La factura ${nueva.folio} quedó registrada, pero no se pudo enviar el primer mensaje: ${describir(error)}`,
    );
  });
  return id;
}

// ponytail: cada factura importada manda su primer Telegram, así que el tope
// evita una lluvia de mensajes; se sube cuando el envío sea por lotes.
const MAXIMO_A_IMPORTAR = 5;

export type ResumenImportacion = {
  importadas: { folio: string; cliente: string }[];
  omitidas: { folio: string; motivo: string }[];
  disponibles: number;
};

export async function importarFacturasEmitidas(
  filtro: { folio?: string },
  ahora: string,
): Promise<ResumenImportacion> {
  const { clienteRut } = await leerAjustes();
  if (!clienteRut) {
    throw new Error("Falta el RUT del cliente en Ajustes para buscar en OpenFactura");
  }

  const documentos = await listarFacturasEmitidas({ rutReceptor: clienteRut, folio: filtro.folio });
  const delEstado = await esOrganismoPublico(clienteRut);

  const resumen: ResumenImportacion = {
    importadas: [],
    omitidas: [],
    disponibles: documentos.length,
  };

  for (const documento of documentos.slice(0, MAXIMO_A_IMPORTAR)) {
    try {
      await registrarFactura(
        {
          folio: documento.folio,
          cliente: {
            nombre: documento.nombreReceptor,
            tipo: delEstado ? "estado" : "privado",
          },
          monto: documento.monto,
          emitidaEl: documento.emitidaEl,
        },
        ahora,
      );
      resumen.importadas.push({ folio: documento.folio, cliente: documento.nombreReceptor });
    } catch (error) {
      resumen.omitidas.push({ folio: documento.folio, motivo: describir(error) });
    }
  }

  return resumen;
}

export async function enviarRecordatorioManual(
  pedido: { facturaId: string; cuerpo: string },
  ahora: string,
): Promise<void> {
  const factura = await obtenerFactura(pedido.facturaId);
  if (!factura) throw new Error(`No existe la factura ${pedido.facturaId}`);
  if (factura.estado === "pagada") {
    throw new Error(`La factura ${factura.folio} ya está pagada`);
  }

  const texto = adjuntarLinkDePago(pedido.cuerpo.trim(), factura);
  await enviarMensaje((await leerAjustes()).clienteTelegramChatId, texto);
  await agregarEvento(factura.id, {
    fecha: ahora,
    tipo: "recordatorio",
    origen: "dueño",
    mensaje: texto,
  });
}

// Payku solo avisa por webhook cuando la app corre en una URL pública, así que
// la app pregunta por los pagos cada vez que alguien mira la cartera.
export async function sincronizarPagos(ahora: string): Promise<ResumenDePagos> {
  const enCobro = (await listarFacturas()).filter(
    (factura) => factura.estado === "en_cobro_automatico",
  );
  const pagos = await Promise.allSettled(
    enCobro.map((factura) => sincronizarPago(factura, ahora)),
  );
  const ids = enCobro.map((factura) => factura.id);

  return {
    pagadas: enCobro
      .filter((_, i) => pagos[i].status === "fulfilled" && pagos[i].value)
      .map((factura) => factura.id),
    fallidos: fallas(pagos, ids),
  };
}

export async function ejecutarTick(reloj: Reloj): Promise<ResumenTick> {
  const pagos = await sincronizarPagos(reloj.ahora);

  const facturas = await listarFacturas();
  const plan = planificarRecordatorios(facturas, reloj.hoy);
  const porId = new Map(facturas.map((factura) => [factura.id, factura]));
  const envios = await Promise.allSettled(
    plan.map(({ facturaId, hito }) =>
      enviarRecordatorioAutomatico(porId.get(facturaId)!, hito, reloj.ahora),
    ),
  );

  return {
    pagadas: pagos.pagadas,
    enviados: plan.filter((_, i) => envios[i].status === "fulfilled"),
    fallidos: [
      ...pagos.fallidos,
      ...fallas(envios, plan.map((recordatorio) => recordatorio.facturaId)),
    ],
  };
}

export async function confirmarPago(orden: string, ahora: string): Promise<void> {
  const factura = await obtenerFactura(orden);
  if (!factura) return;
  await sincronizarPago(factura, ahora);
}

async function sincronizarPago(factura: Factura, ahora: string): Promise<boolean> {
  const detalle = await consultarCobro(factura.paykuId);
  if (!detalle.pagado) return false;
  await marcarPagada(factura.id, ahora);
  return true;
}

async function enviarRecordatorioAutomatico(factura: Factura, hito: Hito, ahora: string) {
  const texto = await redactarRecordatorio(factura, hito);
  await enviarMensaje((await leerAjustes()).clienteTelegramChatId, texto);
  await agregarEvento(factura.id, {
    fecha: ahora,
    tipo: "recordatorio",
    origen: "agente",
    hito,
    mensaje: texto,
  });
}

// Payku solo alcanza URLs públicas; en localhost el tick confirma los pagos.
function urlsDePayku(facturaId: string) {
  const { APP_URL } = appEnv();
  if (!APP_URL.startsWith("https://")) return {};
  return {
    urlRetorno: new URL(`/facturas/${encodeURIComponent(facturaId)}`, APP_URL).toString(),
    urlNotificacion: new URL("/api/payku/notificacion", APP_URL).toString(),
  };
}

function fallas(resultados: PromiseSettledResult<unknown>[], facturaIds: string[]) {
  return resultados.flatMap((resultado, i) =>
    resultado.status === "rejected"
      ? [{ facturaId: facturaIds[i], error: describir(resultado.reason) }]
      : [],
  );
}

function describir(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
