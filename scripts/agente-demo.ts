import { createInterface } from "node:readline";
import type { Content } from "@google/genai";
import { responder } from "@/lib/agente";

// El chat id decide el rol: el del dueño abre sus herramientas, cualquier otro
// entra como cliente y solo ve sus propias facturas.
const [conversacion = "terminal"] = process.argv.slice(2);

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
        const turno = await responder(historial, mensaje, { conversacion });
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
