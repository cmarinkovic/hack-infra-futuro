import type { FunctionCall, FunctionDeclaration, Part } from "@google/genai";
import { z } from "zod";
import { consultarCobro, crearCobro } from "@/lib/payku";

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

const crearLinkPago = definir({
  nombre: "crear_link_pago",
  descripcion:
    "Crea un cobro en Payku y devuelve el link de pago para el cliente. Úsala solo cuando tengas el monto, el concepto y el correo del cliente.",
  parametros: z.object({
    monto: z
      .number()
      .int()
      .positive()
      .max(1_000_000)
      .describe("Monto a cobrar en pesos chilenos (CLP), número entero sin puntos"),
    descripcion: z
      .string()
      .min(3)
      .max(200)
      .describe("Concepto del cobro, por ejemplo 'Asesoría contable'"),
    email: z.email().describe("Correo electrónico del cliente"),
  }),
  ejecutar: async ({ monto, descripcion, email }, { conversacion }) => {
    const cobro = await crearCobro({
      email,
      descripcion,
      monto,
      orden: `tg-${conversacion}-${Date.now()}`.slice(0, 40),
    });
    return { id: cobro.id, estado: cobro.estado, url: cobro.urlPago };
  },
});

const consultarPago = definir({
  nombre: "consultar_pago",
  descripcion:
    "Consulta en Payku el estado de un cobro creado antes. Úsala cuando el cliente diga que ya pagó o pregunte por su pago.",
  parametros: z.object({
    id: z
      .string()
      .min(1)
      .describe("Id del cobro que devolvió crear_link_pago, empieza con 'trx'"),
  }),
  ejecutar: async ({ id }) => {
    const detalle = await consultarCobro(id);
    return {
      id: detalle.id,
      estado: detalle.estado,
      pagado: detalle.pagado,
      monto: detalle.monto,
    };
  },
});

const herramientas = new Map(
  [crearLinkPago, consultarPago].map((herramienta) => [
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
