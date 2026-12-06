import { Bot } from "grammy";
import type { Update } from "grammy/types";
import { conContexto, responder } from "@/lib/agente";
import type { Rol } from "@/lib/agente/identidad";
import { telegramEnv } from "@/lib/env";
import { borrarHistorial, guardarHistorial, leerHistorial } from "@/lib/memoria";

const BIENVENIDA: Record<Rol, string> = {
  cliente:
    "Hola, soy CobraBot. Dime a qué empresa le debes y te envío los links de pago de tus facturas pendientes.",
  dueño:
    "Hola, soy CobraBot. Pregúntame cómo va tu cobranza, o pídeme ingresar una factura, cobrar una o correr el agente.",
};

const SOLO_TEXTO = "Por ahora solo entiendo mensajes de texto.";

const FALLA = "Tuve un problema para responder. Intenta de nuevo en un momento.";

async function crearBot(): Promise<Bot> {
  const bot = new Bot(telegramEnv().TELEGRAM_BOT_TOKEN);

  bot.command("start", async (ctx) => {
    const conversacion = String(ctx.chat.id);
    await borrarHistorial(conversacion);
    const { rol } = await conContexto(conversacion);
    await ctx.reply(BIENVENIDA[rol]);
  });

  bot.on("message:text", async (ctx) => {
    const conversacion = String(ctx.chat.id);
    await ctx.replyWithChatAction("typing");

    try {
      const historial = await leerHistorial(conversacion);
      const turno = await responder(historial, ctx.message.text, { conversacion });
      await guardarHistorial(conversacion, turno.historial);
      await ctx.reply(turno.texto);
    } catch (error) {
      console.error("Error al responder en Telegram", error);
      await ctx.reply(FALLA);
    }
  });

  bot.on("message", (ctx) => ctx.reply(SOLO_TEXTO));

  await bot.init();
  return bot;
}

let bot: Promise<Bot> | undefined;

export async function procesarActualizacion(actualizacion: Update): Promise<void> {
  bot ??= crearBot();
  await (await bot).handleUpdate(actualizacion);
}

export function secretoValido(secreto: string | null): boolean {
  return secreto === telegramEnv().TELEGRAM_WEBHOOK_SECRET;
}

export async function registrarWebhook(urlBase: string) {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET } = telegramEnv();
  const bot = new Bot(TELEGRAM_BOT_TOKEN);
  const url = new URL("/api/telegram", urlBase).toString();

  await bot.api.setWebhook(url, {
    secret_token: TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });

  return { yo: await bot.api.getMe(), webhook: await bot.api.getWebhookInfo() };
}
