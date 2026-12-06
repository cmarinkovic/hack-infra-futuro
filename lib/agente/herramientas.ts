import type { FunctionCall, FunctionDeclaration, Part } from "@google/genai";
import { z } from "zod";
import type { Rol } from "@/lib/agente/identidad";
import {
  ejecutarTick,
  fechaDeHoy,
  idDeFactura,
  enviarRecordatorioManual,
  registrarFactura,
  relojDe,
} from "@/lib/cobranza/acciones";
import { formatearFecha, formatearMonto } from "@/lib/cobranza/formato";
import type { Factura } from "@/lib/cobranza/modelo";
import { coincideDueno, vencimiento } from "@/lib/cobranza/reglas";
import { describirFactura, resumenDeCartera } from "@/lib/cobranza/vista";
import { agregarEvento, listarFacturas, obtenerFactura } from "@/lib/db";
import { leerAjustes } from "@/lib/ajustes";
import { borradorDeRecordatorio } from "@/lib/redactor";

export type Contexto = {
  conversacion: string;
  rol: Rol;
};

type Resultado = Record<string, unknown>;

type Herramienta = {
  rol: Rol;
  declaracion: FunctionDeclaration;
  ejecutar: (argumentos: unknown, contexto: Contexto) => Promise<Resultado>;
};

function definir<T extends z.ZodObject>(config: {
  rol: Rol;
  nombre: string;
  descripcion: string;
  parametros: T;
  ejecutar: (argumentos: z.output<T>, contexto: Contexto) => Promise<Resultado>;
}): Herramienta {
  const conParametros = Object.keys(config.parametros.shape).length > 0;

  return {
    rol: config.rol,
    declaracion: {
      name: config.nombre,
      description: config.descripcion,
      ...(conParametros && {
        parametersJsonSchema: z.toJSONSchema(config.parametros),
      }),
    },
    ejecutar: (argumentos, contexto) =>
      config.ejecutar(config.parametros.parse(argumentos), contexto),
  };
}

const SIN_FACTURAS =
  "No encontré facturas pendientes asociadas a esta cuenta de Telegram para ese nombre.";

const listarFacturasPendientes = definir({
  rol: "cliente",
  nombre: "listar_facturas_pendientes",
  descripcion:
    "Entrega los links de pago de las facturas pendientes que el cliente que escribe tiene con una empresa. Úsala cuando el cliente nombre a la empresa a la que le debe.",
  parametros: z.object({
    nombre_dueno: z
      .string()
      .min(1)
      .max(200)
      .describe("Nombre de la empresa o persona a la que el cliente le debe, tal como lo escribió"),
  }),
  ejecutar: async ({ nombre_dueno }, { conversacion }) => {
    const ajustes = await leerAjustes();
    const autorizado =
      conversacion === ajustes.clienteTelegramChatId &&
      coincideDueno(nombre_dueno, ajustes.duenoNombre);
    if (!autorizado) return { facturas: [], mensaje: SIN_FACTURAS };

    const pendientes = (await listarFacturas()).filter(
      (factura) => factura.estado === "en_cobro_automatico",
    );
    await registrarEntrega(pendientes);

    return {
      facturas: pendientes.map((factura) => ({
        folio: factura.folio,
        monto: formatearMonto(factura.monto),
        vence: formatearFecha(vencimiento(factura)),
        link: factura.urlPago,
      })),
      ...(pendientes.length === 0 && { mensaje: "Este cliente no tiene facturas pendientes con esa empresa: todas están pagadas." }),
    };
  },
});

const verCartera = definir({
  rol: "dueño",
  nombre: "ver_cartera",
  descripcion:
    "Entrega el estado de la cobranza: total por cobrar, cada factura con su monto, plazo y último movimiento, los pagos del mes y los mensajes enviados hoy. Úsala para cualquier pregunta sobre cómo va la cobranza.",
  parametros: z.object({}),
  ejecutar: async () => {
    const hoy = fechaDeHoy();
    const facturas = await listarFacturas();
    const resumen = resumenDeCartera(facturas, hoy);

    return {
      hoy,
      por_cobrar: resumen.porCobrarTexto,
      facturas_en_cobro: resumen.enCobro,
      facturas_vencidas: resumen.vencidas,
      mensajes_enviados_hoy: resumen.mensajesHoy,
      recuperado_en_el_mes: resumen.recuperadoTexto,
      pagos_en_el_mes: resumen.pagos,
      facturas: facturas.map((factura) => resumirFactura(factura, hoy)),
    };
  },
});

const crearFactura = definir({
  rol: "dueño",
  nombre: "crear_factura",
  descripcion:
    "Ingresa una factura al cobro automático: crea el link de pago en Payku y le envía al cliente el primer mensaje por Telegram. Llámala solo después de que el dueño confirme los datos.",
  parametros: z.object({
    cliente: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .describe("Nombre del cliente que debe la factura"),
    tipo: z
      .enum(["privado", "estado"])
      .describe("privado: empresa, paga en 30 días. estado: organismo público, paga en 60 días"),
    folio: z.string().trim().min(1).max(20).describe("Número de la factura"),
    monto: z
      .number()
      .int()
      .positive()
      .describe("Monto en pesos chilenos, sin puntos ni símbolos"),
    emitida_el: z.iso
      .date()
      .optional()
      .describe("Fecha de emisión en formato YYYY-MM-DD; por defecto, hoy"),
  }),
  ejecutar: async ({ cliente, tipo, folio, monto, emitida_el }) => {
    const id = await registrarFactura(
      {
        folio,
        cliente: { nombre: cliente, tipo },
        monto,
        emitidaEl: emitida_el ?? fechaDeHoy(),
      },
      new Date().toISOString(),
    );

    const factura = await obtenerFactura(id);
    if (!factura) throw new Error(`la factura ${folio} se creó pero no se pudo leer`);

    return {
      creada: true,
      folio,
      monto: formatearMonto(factura.monto),
      vence: formatearFecha(vencimiento(factura)),
      link_de_pago: factura.urlPago,
      aviso: "El cliente ya recibió el link de pago por Telegram.",
    };
  },
});

const enviarRecordatorio = definir({
  rol: "dueño",
  nombre: "enviar_recordatorio",
  descripcion:
    "Envía ahora un recordatorio por Telegram al cliente de una factura, con su link de pago al final. Llámala solo después de que el dueño confirme a qué factura va.",
  parametros: z.object({
    folio: z.string().trim().min(1).max(20).describe("Número de la factura a cobrar"),
    mensaje: z
      .string()
      .trim()
      .min(1)
      .max(600)
      .optional()
      .describe("Texto del recordatorio; por defecto, el texto estándar con el monto y el vencimiento"),
  }),
  ejecutar: async ({ folio, mensaje }) => {
    const facturaId = idDeFactura(folio);
    const factura = await obtenerFactura(facturaId);
    if (!factura) throw new Error(`no existe una factura con folio ${folio}`);

    const cuerpo = mensaje ?? borradorDeRecordatorio(factura, fechaDeHoy());
    await enviarRecordatorioManual({ facturaId, cuerpo }, new Date().toISOString());

    return { enviado: true, folio, texto: cuerpo };
  },
});

const correrAgente = definir({
  rol: "dueño",
  nombre: "correr_agente",
  descripcion:
    "Corre un ciclo del agente: confirma en Payku los pagos de las facturas en cobro y envía los recordatorios que correspondan a esa fecha. Llámala solo después de que el dueño confirme la fecha.",
  parametros: z.object({
    fecha: z.iso
      .date()
      .optional()
      .describe("Fecha a simular en formato YYYY-MM-DD; por defecto, hoy"),
  }),
  ejecutar: async ({ fecha }) => {
    const reloj = relojDe(fecha ?? fechaDeHoy());
    const resumen = await ejecutarTick(reloj);
    const folios = new Map(
      (await listarFacturas()).map((factura) => [factura.id, factura.folio]),
    );

    return {
      fecha: reloj.hoy,
      pagos_confirmados: resumen.pagadas.map((id) => folios.get(id) ?? id),
      recordatorios_enviados: resumen.enviados.map(({ facturaId, hito }) => ({
        folio: folios.get(facturaId) ?? facturaId,
        hito,
      })),
      fallidos: resumen.fallidos.map(({ facturaId, error }) => ({
        folio: folios.get(facturaId) ?? facturaId,
        error,
      })),
    };
  },
});

function resumirFactura(factura: Factura, hoy: string) {
  const vista = describirFactura(factura, hoy);
  return {
    folio: vista.folio,
    cliente: vista.cliente,
    tipo: vista.esDelEstado ? "estado" : "privado",
    monto: vista.montoTexto,
    plazo: vista.plazoTexto,
    vence: vista.venceTexto,
    estado: vista.pagada ? "pagada" : "en cobro",
    ultimo_movimiento: vista.ultimoMovimiento,
  };
}

async function registrarEntrega(facturas: Factura[]) {
  const fecha = new Date().toISOString();
  await Promise.all(
    facturas.map((factura) =>
      agregarEvento(factura.id, {
        fecha,
        tipo: "recordatorio",
        origen: "agente",
        mensaje: "Link de pago entregado por Telegram a pedido del cliente",
      }),
    ),
  );
}

const herramientas = new Map(
  [listarFacturasPendientes, verCartera, crearFactura, enviarRecordatorio, correrAgente].map(
    (herramienta) => [herramienta.declaracion.name, herramienta],
  ),
);

export function declaracionesPara(rol: Rol): FunctionDeclaration[] {
  return [...herramientas.values()]
    .filter((herramienta) => herramienta.rol === rol)
    .map((herramienta) => herramienta.declaracion);
}

function describirError(error: unknown): string {
  if (error instanceof z.ZodError) return `datos inválidos: ${z.prettifyError(error)}`;
  return error instanceof Error ? error.message : String(error);
}

export async function ejecutarHerramienta(
  llamada: FunctionCall,
  contexto: Contexto,
): Promise<Part> {
  const herramienta = llamada.name ? herramientas.get(llamada.name) : undefined;

  let resultado: Resultado;
  try {
    if (!herramienta || herramienta.rol !== contexto.rol) {
      throw new Error(`herramienta no disponible: ${llamada.name}`);
    }
    resultado = await herramienta.ejecutar(llamada.args ?? {}, contexto);
  } catch (error) {
    resultado = { error: describirError(error) };
  }

  return {
    functionResponse: { id: llamada.id, name: llamada.name, response: resultado },
  };
}
