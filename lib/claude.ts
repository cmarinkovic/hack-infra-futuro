import Anthropic from "@anthropic-ai/sdk";
import { anthropicEnv } from "@/lib/env";

export const MODELO = "claude-haiku-5-5";

let cliente: Anthropic | undefined;

export function claude(): Anthropic {
  cliente ??= new Anthropic({ apiKey: anthropicEnv().ANTHROPIC_API_KEY });
  return cliente;
}
