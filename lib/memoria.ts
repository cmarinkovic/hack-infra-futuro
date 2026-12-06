import type { Content } from "@google/genai";

const conversaciones = new Map<string, Content[]>();

export async function leerHistorial(conversacion: string): Promise<Content[]> {
  return conversaciones.get(conversacion) ?? [];
}

export async function guardarHistorial(
  conversacion: string,
  historial: Content[],
): Promise<void> {
  conversaciones.set(conversacion, historial);
}

export async function borrarHistorial(conversacion: string): Promise<void> {
  conversaciones.delete(conversacion);
}
