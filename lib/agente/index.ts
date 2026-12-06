import type { Content } from "@google/genai";
import {
  declaraciones,
  ejecutarHerramienta,
  type Contexto,
} from "@/lib/agente/herramientas";
import { INSTRUCCIONES } from "@/lib/agente/instrucciones";
import { gemini, modelo } from "@/lib/gemini";

const MAXIMO_DE_VUELTAS = 5;

const SIN_RESPUESTA = "No pude procesar tu mensaje. ¿Puedes intentarlo de nuevo?";

export type Turno = {
  texto: string;
  historial: Content[];
};

export async function responder(
  historial: Content[],
  mensaje: string,
  contexto: Contexto,
): Promise<Turno> {
  const contenidos: Content[] = [
    ...historial,
    { role: "user", parts: [{ text: mensaje }] },
  ];

  for (let vuelta = 0; vuelta < MAXIMO_DE_VUELTAS; vuelta++) {
    const respuesta = await gemini().models.generateContent({
      model: modelo(),
      contents: contenidos,
      config: {
        systemInstruction: INSTRUCCIONES,
        tools: [{ functionDeclarations: declaraciones }],
      },
    });

    const contenido = respuesta.candidates?.[0]?.content;
    if (!contenido?.parts?.length) {
      return { texto: SIN_RESPUESTA, historial };
    }
    contenidos.push(contenido);

    const llamadas = respuesta.functionCalls;
    if (!llamadas?.length) {
      return { texto: respuesta.text?.trim() || SIN_RESPUESTA, historial: contenidos };
    }

    const resultados = await Promise.all(
      llamadas.map((llamada) => ejecutarHerramienta(llamada, contexto)),
    );
    contenidos.push({ role: "user", parts: resultados });
  }

  return { texto: SIN_RESPUESTA, historial };
}
