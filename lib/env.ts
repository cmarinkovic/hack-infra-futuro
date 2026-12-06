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
