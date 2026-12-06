import { createInterface } from "node:readline";
import type { Content } from "@google/genai";
import { responder } from "@/lib/agente";

async function main() {
  const consola = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "tú> ",
  });

  let historial: Content[] = [];
  let cerrada = false;
  consola.on("close", () => {
    cerrada = true;
  });

  console.log("Chat con CobraBot. Escribe 'salir' para terminar.\n");
  consola.prompt();

  for await (const linea of consola) {
    const mensaje = linea.trim();
    if (mensaje === "salir") break;

    if (mensaje) {
      try {
        const turno = await responder(historial, mensaje, { conversacion: "terminal" });
        historial = turno.historial;
        console.log(`\nCobraBot> ${turno.texto}\n`);
      } catch (error) {
        console.error(`\nError: ${error instanceof Error ? error.message : error}\n`);
      }
    }

    if (!cerrada) consola.prompt();
  }

  consola.close();
}

main();
