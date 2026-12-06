import { cookies } from "next/headers";
import { connection } from "next/server";
import { z } from "zod";
import { fechaDeHoy, relojDe, type Reloj } from "@/lib/cobranza/acciones";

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
  return fechaDeHoy();
}

export async function fijarHoy(fecha: unknown): Promise<string> {
  const hoy = fechaValida(fecha) ?? (await hoyDelDemo());
  (await cookies()).set(COOKIE, hoy, { httpOnly: true, sameSite: "lax", path: "/" });
  return hoy;
}

function fechaValida(valor: unknown): string | undefined {
  return z.iso.date().safeParse(valor).data;
}
