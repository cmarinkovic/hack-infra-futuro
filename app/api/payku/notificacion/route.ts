import { after } from "next/server";
import { z } from "zod";
import { confirmarPago } from "@/lib/cobranza/acciones";

// Payku avisa con el `order` que enviamos al crear el cobro; el estado se vuelve
// a consultar en Payku, así que un POST falso no marca nada como pagado.
const aviso = z.object({ order: z.string().min(1) });

export async function POST(request: Request) {
  const campos = aviso.safeParse(await request.json());
  if (!campos.success) {
    return new Response("Aviso sin orden", { status: 400 });
  }

  const { order } = campos.data;
  after(async () => {
    try {
      await confirmarPago(order, new Date().toISOString());
    } catch (error) {
      console.error(`Error al confirmar el pago de la orden ${order}`, error);
    }
  });

  return new Response("ok");
}
