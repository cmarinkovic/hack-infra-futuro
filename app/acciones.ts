"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guardarAjustes } from "@/lib/ajustes";
import {
  ejecutarTick,
  enviarRecordatorioManual,
  importarFacturasEmitidas,
  registrarFactura,
  relojDe,
  sincronizarPagos,
  type ResumenImportacion,
} from "@/lib/cobranza/acciones";
import { fijarHoy, reloj } from "@/app/_demo/reloj";

const nuevaFactura = z.object({
  folio: z.string().trim().min(1, "Falta el N° de factura"),
  nombre: z.string().trim().min(1, "Falta el nombre del cliente"),
  tipo: z.enum(["privado", "estado"]),
  monto: z.coerce.number().int().positive("El monto debe ser un número entero de pesos"),
  emitidaEl: z.iso.date(),
});

const recordatorio = z.object({
  facturaId: z.string().trim().min(1),
  cuerpo: z.string().trim().min(1, "Escribe el mensaje antes de enviarlo"),
});

export async function crearFactura(_previo: string | null, datos: FormData) {
  const campos = nuevaFactura.safeParse(Object.fromEntries(datos));
  if (!campos.success) return z.prettifyError(campos.error);

  const { folio, nombre, tipo, monto, emitidaEl } = campos.data;
  const { ahora } = await reloj();

  let id: string;
  try {
    id = await registrarFactura(
      { folio, cliente: { nombre, tipo }, monto, emitidaEl },
      ahora,
    );
  } catch (error) {
    return describir(error);
  }

  revalidatePath("/", "layout");
  redirect(`/facturas/${id}`);
}

export async function enviarRecordatorio(
  _previo: { error?: string; enviado?: boolean } | null,
  datos: FormData,
): Promise<{ error?: string; enviado?: boolean }> {
  const campos = recordatorio.safeParse(Object.fromEntries(datos));
  if (!campos.success) return { error: z.prettifyError(campos.error) };

  const { ahora } = await reloj();
  try {
    await enviarRecordatorioManual(campos.data, ahora);
  } catch (error) {
    return { error: describir(error) };
  }

  revalidatePath("/", "layout");
  return { enviado: true };
}

export async function guardarConfiguracion(
  _previo: { error?: string; guardado?: boolean } | null,
  datos: FormData,
): Promise<{ error?: string; guardado?: boolean }> {
  try {
    await guardarAjustes(Object.fromEntries(datos));
  } catch (error) {
    return { error: describir(error) };
  }

  revalidatePath("/", "layout");
  return { guardado: true };
}

export async function importarFacturas(
  _previo: { error?: string; resumen?: ResumenImportacion } | null,
  datos: FormData,
): Promise<{ error?: string; resumen?: ResumenImportacion }> {
  const folio = datos.get("folio");
  const { ahora } = await reloj();

  try {
    const resumen = await importarFacturasEmitidas(
      { folio: typeof folio === "string" && folio.trim() !== "" ? folio.trim() : undefined },
      ahora,
    );
    revalidatePath("/", "layout");
    return { resumen };
  } catch (error) {
    return { error: describir(error) };
  }
}

export async function revisarPagos(): Promise<number> {
  const { ahora } = await reloj();
  const { pagadas } = await sincronizarPagos(ahora);
  if (pagadas.length > 0) revalidatePath("/", "layout");
  return pagadas.length;
}

export async function correrAgente(datos: FormData) {
  await ejecutarTick(relojDe(await fijarHoy(datos.get("hoy"))));
  revalidatePath("/", "layout");
}

export async function verOtroDia(datos: FormData) {
  await fijarHoy(datos.get("hoy"));
  revalidatePath("/", "layout");
}

function describir(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
