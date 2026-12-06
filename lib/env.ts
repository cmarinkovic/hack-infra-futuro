import { z } from "zod";

const appSchema = z.object({
  APP_URL: z.url(),
});

const geminiSchema = z.object({
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
});

const paykuSchema = z.object({
  PAYKU_BASE_URL: z.url().default("https://des.payku.cl/api"),
  PAYKU_PUBLIC_TOKEN: z.string().min(1),
});

const cromaSchema = z.object({
  CROMA_BASE_URL: z.url().default("https://api.croma.run"),
  CROMA_API_KEY: z.string().regex(/^croma_(live|test)_\w+$/),
});

const telegramSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[\w-]+$/),
  TELEGRAM_WEBHOOK_SECRET: z.string().regex(/^[\w-]{16,256}$/),
});

const databaseSchema = z.object({
  DATABASE_URL: z.url(),
});

// ponytail: un solo contacto para todas las facturas del demo; se reemplaza
// por el contacto de cada cliente cuando la app lo guarde.
const clienteDemoSchema = z.object({
  DEMO_CLIENTE_EMAIL: z.email(),
  DEMO_CLIENTE_TELEFONO: z.string().regex(/^\+\d{8,15}$/),
  DEMO_CLIENTE_TELEGRAM_CHAT_ID: z
    .string()
    .regex(
      /^-?\d+$/,
      "debe ser el id numérico de Telegram, no el @usuario; se obtiene escribiéndole a @userinfobot",
    ),
});

const duenoDemoSchema = z.object({
  DEMO_DUENO_NOMBRE: z.string().trim().min(1),
});

function createLoader<T extends z.ZodType>(name: string, schema: T) {
  let cached: z.output<T> | undefined;

  return (): z.output<T> => {
    if (cached) return cached;

    const result = schema.safeParse(process.env);
    if (!result.success) {
      throw new Error(
        `Configuración de ${name} inválida:\n${z.prettifyError(result.error)}`,
      );
    }

    cached = result.data;
    return cached;
  };
}

export const appEnv = createLoader("la app", appSchema);
export const geminiEnv = createLoader("Gemini", geminiSchema);
export const paykuEnv = createLoader("Payku", paykuSchema);
export const cromaEnv = createLoader("Croma", cromaSchema);
export const telegramEnv = createLoader("Telegram", telegramSchema);
export const databaseEnv = createLoader("la base de datos", databaseSchema);
export const clienteDemoEnv = createLoader("el cliente demo", clienteDemoSchema);
export const duenoDemoEnv = createLoader("el dueño demo", duenoDemoSchema);
