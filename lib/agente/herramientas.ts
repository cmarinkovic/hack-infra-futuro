import type { FunctionCall, FunctionDeclaration, Part } from "@google/genai";
import { z } from "zod";
import type { Factura } from "@/lib/cobranza/modelo";
import { formatearFecha, formatearMonto } from "@/lib/cobranza/formato";
import { coincideDueno, vencimiento } from "@/lib/cobranza/reglas";
import { agregarEvento, listarFacturas } from "@/lib/db";
import { clienteDemoEnv, duenoDemoEnv } from "@/lib/env";

export type Contexto = {
  conversacion: string;
};

type Resultado = Record<string, unknown>;

type Herramienta = {
  declaracion: FunctionDeclaration;
  ejecutar: (argumentos: unknown, contexto: Contexto) => Promise<Resultado>;
};

function definir<T extends z.ZodObject>(config: {
  nombre: string;
  descripcion: string;
  parametros: T;
  ejecutar: (argumentos: z.output<T>, contexto: Contexto) => Promise<Resultado>;
}): Herramienta {
  return {
    declaracion: {
      name: config.nombre,
      description: config.descripcion,
      parametersJsonSchema: z.toJSONSchema(config.parametros),
    },
    ejecutar: (argumentos, contexto) =>
      config.ejecutar(config.parametros.parse(argumentos), contexto),
  };
}

const SIN_FACTURAS =
  "No encontré facturas pendientes asociadas a esta cuenta de Telegram para ese nombre.";

const listarFacturasPendientes = definir({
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
    const autorizado =
      conversacion === clienteDemoEnv().DEMO_CLIENTE_TELEGRAM_CHAT_ID &&
      coincideDueno(nombre_dueno, duenoDemoEnv().DEMO_DUENO_NOMBRE);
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
  [listarFacturasPendientes].map((herramienta) => [
    herramienta.declaracion.name,
    herramienta,
  ]),
);

export const declaraciones = [...herramientas.values()].map(
  (herramienta) => herramienta.declaracion,
);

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
    if (!herramienta) throw new Error(`herramienta desconocida: ${llamada.name}`);
    resultado = await herramienta.ejecutar(llamada.args ?? {}, contexto);
  } catch (error) {
    resultado = { error: describirError(error) };
  }

  return {
    functionResponse: { id: llamada.id, name: llamada.name, response: resultado },
  };
}
