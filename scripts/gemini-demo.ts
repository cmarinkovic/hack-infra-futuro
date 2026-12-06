import { gemini, modelo } from "@/lib/gemini";

async function main() {
  const respuesta = await gemini().models.generateContent({
    model: modelo(),
    contents: "Responde en una sola frase: ¿estás funcionando?",
  });

  const bloqueo = respuesta.promptFeedback?.blockReason;
  if (bloqueo) {
    throw new Error(`Gemini bloqueó la solicitud: ${bloqueo}`);
  }

  const uso = respuesta.usageMetadata;

  console.log("Conexión con Gemini exitosa");
  console.log(`  modelo:    ${respuesta.modelVersion ?? modelo()}`);
  console.log(`  respuesta: ${respuesta.text ?? "(sin texto)"}`);
  console.log(
    `  tokens:    ${uso?.promptTokenCount ?? 0} entrada / ${uso?.candidatesTokenCount ?? 0} salida`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
