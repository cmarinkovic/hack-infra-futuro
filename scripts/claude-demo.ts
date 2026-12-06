import { claude, MODELO } from "@/lib/claude";

async function main() {
  const respuesta = await claude().messages.create({
    model: MODELO,
    max_tokens: 2048,
    messages: [
      { role: "user", content: "Responde en una sola frase: ¿estás funcionando?" },
    ],
  });

  if (respuesta.stop_reason === "refusal") {
    throw new Error("Claude rechazó la solicitud");
  }

  const texto = respuesta.content
    .flatMap((bloque) => (bloque.type === "text" ? [bloque.text] : []))
    .join("\n");

  console.log("Conexión con Claude exitosa");
  console.log(`  modelo:    ${respuesta.model}`);
  console.log(`  respuesta: ${texto}`);
  console.log(
    `  tokens:    ${respuesta.usage.input_tokens} entrada / ${respuesta.usage.output_tokens} salida`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
