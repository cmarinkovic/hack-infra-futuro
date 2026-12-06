import { z } from "zod";
import { guardarConfiguracion, leerConfiguracion } from "@/lib/db";

// Los ajustes del demo se editan en /ajustes y viven en la tabla `ajustes`: no
// hay variables de entorno detrás.
const chatId = z
  .string()
  .regex(/^-?\d+$/, "debe ser el id numérico de Telegram, no el @usuario");

export const ajustesSchema = z.object({
  duenoNombre: z.string().trim().min(1, "falta el nombre del dueño"),
  // Sin chat id del dueño nadie manda en el bot: todos entran como clientes.
  duenoTelegramChatId: chatId.optional(),
  clienteEmail: z.email("debe ser un correo válido"),
  clienteTelefono: z
    .string()
    .regex(/^\+\d{8,15}$/, "debe ser un teléfono en formato E.164, por ejemplo +56912341234"),
  clienteTelegramChatId: chatId,
  clienteRut: z
    .string()
    .regex(/^\d{7,8}-[\dkK]$/, "debe ser un RUT con guion y dígito verificador")
    .optional(),
});

export type Ajustes = z.output<typeof ajustesSchema>;

export async function leerAjustes(): Promise<Ajustes> {
  const campos = ajustesSchema.safeParse(await valoresCrudos());
  if (!campos.success) {
    throw new Error(
      `Completa estos datos en la pantalla Ajustes:\n${z.prettifyError(campos.error)}`,
    );
  }
  return campos.data;
}

export async function guardarAjustes(valores: Record<string, unknown>): Promise<Ajustes> {
  const campos = ajustesSchema.safeParse(conTextoUtil(valores));
  if (!campos.success) throw new Error(z.prettifyError(campos.error));

  await guardarConfiguracion(sinVacios(campos.data));
  return campos.data;
}

// Para el formulario: muestra lo que haya, sin exigir que esté completo.
export async function leerAjustesParciales(): Promise<Partial<Ajustes>> {
  return ajustesSchema.partial().parse(await valoresCrudos());
}

async function valoresCrudos(): Promise<Record<string, string>> {
  return sinVacios(await leerConfiguracion());
}

// Un campo que el formulario manda vacío es un campo sin responder, no un valor
// inválido: se saca antes de validar para que los opcionales puedan quedar en blanco.
function conTextoUtil(valores: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(valores)
      .map(([clave, valor]) => [clave, typeof valor === "string" ? valor.trim() : ""])
      .filter(([, valor]) => valor !== ""),
  );
}

function sinVacios(valores: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(valores).filter(([, valor]) => typeof valor === "string" && valor !== ""),
  ) as Record<string, string>;
}
