import { GoogleGenAI } from "@google/genai";
import { geminiEnv } from "@/lib/env";

let cliente: GoogleGenAI | undefined;

export function gemini(): GoogleGenAI {
  cliente ??= new GoogleGenAI({ apiKey: geminiEnv().GEMINI_API_KEY });
  return cliente;
}

export function modelo(): string {
  return geminiEnv().GEMINI_MODEL;
}
