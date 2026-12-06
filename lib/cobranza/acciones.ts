import type { Factura, Hito, Recordatorio, TipoCliente } from "@/lib/cobranza/modelo";
import { planificarRecordatorios } from "@/lib/cobranza/reglas";
import {
  agregarEvento,
  guardarFactura,
  listarFacturas,
  marcarPagada,
  obtenerFactura,
} from "@/lib/db";
import { appEnv, clienteDemoEnv } from "@/lib/env";
import { enviarMensaje } from "@/lib/mensajero";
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
    email: clienteDemoEnv().DEMO_CLIENTE_EMAIL,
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
  await enviarMensaje(clienteDemoEnv().DEMO_CLIENTE_TELEGRAM_CHAT_ID, texto);
  await agregarEvento(factura.id, {
    fecha: ahora,
    tipo: "recordatorio",
    origen: "dueño",
    mensaje: texto,
  });
}

export async function ejecutarTick(reloj: Reloj): Promise<ResumenTick> {
  const enCobro = (await listarFacturas()).filter(
    (factura) => factura.estado === "en_cobro_automatico",
  );
  const pagos = await Promise.allSettled(
    enCobro.map((factura) => sincronizarPago(factura, reloj.ahora)),
  );

  const facturas = await listarFacturas();
  const plan = planificarRecordatorios(facturas, reloj.hoy);
  const porId = new Map(facturas.map((factura) => [factura.id, factura]));
  const envios = await Promise.allSettled(
    plan.map(({ facturaId, hito }) =>
      enviarRecordatorioAutomatico(porId.get(facturaId)!, hito, reloj.ahora),
    ),
  );

  return {
    pagadas: enCobro
      .filter((_, i) => pagos[i].status === "fulfilled" && pagos[i].value)
      .map((factura) => factura.id),
    enviados: plan.filter((_, i) => envios[i].status === "fulfilled"),
    fallidos: [
      ...fallas(pagos, enCobro.map((factura) => factura.id)),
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
  await enviarMensaje(clienteDemoEnv().DEMO_CLIENTE_TELEGRAM_CHAT_ID, texto);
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
