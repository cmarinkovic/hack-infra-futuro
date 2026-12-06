import { Api } from "grammy";
import { telegramEnv } from "@/lib/env";

let api: Api | undefined;

export async function enviarMensaje(chatId: string, texto: string): Promise<void> {
  api ??= new Api(telegramEnv().TELEGRAM_BOT_TOKEN);
  await api.sendMessage(chatId, texto);
}
