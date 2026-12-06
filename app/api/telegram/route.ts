import { after } from "next/server";
import type { Update } from "grammy/types";
import { procesarActualizacion, secretoValido } from "@/lib/telegram";

export async function POST(request: Request) {
  if (!secretoValido(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return new Response("No autorizado", { status: 401 });
  }

  const actualizacion = (await request.json()) as Update;

  after(async () => {
    try {
      await procesarActualizacion(actualizacion);
    } catch (error) {
      console.error("Error al procesar la actualización de Telegram", error);
    }
  });

  return new Response("ok");
}
