import { cookies } from "next/headers";
import { connection } from "next/server";
import { z } from "zod";
import type { Reloj } from "@/lib/cobranza/acciones";

// ponytail: la fecha simulada vive en una cookie para viajar en el tiempo durante
// el demo; en producción el cron pasa la fecha real y esta cookie no se usa.
const COOKIE = "pinpay_hoy";

export async function reloj(): Promise<Reloj> {
  const hoy = await hoyDelDemo();
  await connection();
  return relojDe(hoy);
}

export async function hoyDelDemo(): Promise<string> {
  const guardada = fechaValida((await cookies()).get(COOKIE)?.value);
  if (guardada) return guardada;

  await connection();
  return hoyReal();
}

export async function fijarHoy(fecha: unknown): Promise<string> {
  const hoy = fechaValida(fecha) ?? (await hoyDelDemo());
  (await cookies()).set(COOKIE, hoy, { httpOnly: true, sameSite: "lax", path: "/" });
  return hoy;
}

export function relojDe(hoy: string): Reloj {
  return { hoy, ahora: `${hoy}T${new Date().toISOString().slice(11)}` };
}

function fechaValida(valor: unknown): string | undefined {
  return z.iso.date().safeParse(valor).data;
}

function hoyReal(): string {
  return new Date().toISOString().slice(0, 10);
}
