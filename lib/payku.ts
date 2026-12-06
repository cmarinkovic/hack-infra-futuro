import { z } from "zod";
import { paykuEnv } from "@/lib/env";

export class PaykuError extends Error {
  constructor(
    readonly httpStatus: number,
    readonly detalle: string,
  ) {
    super(`Payku respondió ${httpStatus}: ${detalle}`);
    this.name = "PaykuError";
  }
}

const nuevoCobroSchema = z.object({
  email: z.email().max(100),
  orden: z.string().min(1).max(40),
  descripcion: z.string().min(1).max(2000),
  monto: z.number().int().positive(),
  urlRetorno: z.url().max(200).optional(),
  urlNotificacion: z.url().max(600).optional(),
});

export type NuevoCobro = z.input<typeof nuevoCobroSchema>;

const cobroCreadoSchema = z.object({
  status: z.string(),
  id: z.string(),
  url: z.url(),
});

const detalleCobroSchema = z.object({
  status: z.string(),
  id: z.string().nullish(),
  order: z.coerce.string().nullish(),
  email: z.string(),
  subject: z.string(),
  amount: z.coerce.number(),
  created_at: z.string().nullish(),
  payment: z
    .object({ media: z.string().nullish() })
    .partial()
    .nullish()
    .catch(null),
});

export type Cobro = {
  id: string;
  estado: string;
  urlPago: string;
};

export type DetalleCobro = {
  id: string;
  estado: string;
  pagado: boolean;
  orden: string | null;
  email: string;
  descripcion: string;
  monto: number;
  creadoEn: string | null;
  medioPago: string | null;
};

function describirError(body: unknown): string {
  if (body && typeof body === "object" && "message_error" in body) {
    const mensaje = body.message_error;
    if (typeof mensaje === "string") return mensaje;
    if (mensaje && typeof mensaje === "object" && "error" in mensaje) {
      return String(mensaje.error);
    }
    return JSON.stringify(mensaje);
  }
  return body === null ? "respuesta vacía o no JSON" : JSON.stringify(body);
}

async function solicitar(path: string, init: RequestInit = {}): Promise<unknown> {
  const { PAYKU_BASE_URL, PAYKU_PUBLIC_TOKEN } = paykuEnv();

  const response = await fetch(`${PAYKU_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${PAYKU_PUBLIC_TOKEN}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
  });

  const body: unknown = await response.json().catch(() => null);
  const fallido =
    body !== null &&
    typeof body === "object" &&
    "status" in body &&
    body.status === "failed";

  if (!response.ok || fallido) {
    throw new PaykuError(response.status, describirError(body));
  }

  return body;
}

export async function crearCobro(datos: NuevoCobro): Promise<Cobro> {
  const cobro = nuevoCobroSchema.parse(datos);

  const body = await solicitar("/transaction", {
    method: "POST",
    body: JSON.stringify({
      email: cobro.email,
      order: cobro.orden,
      subject: cobro.descripcion,
      amount: cobro.monto,
      currency: "CLP",
      urlreturn: cobro.urlRetorno,
      urlnotify: cobro.urlNotificacion,
    }),
  });

  const respuesta = cobroCreadoSchema.parse(body);
  return { id: respuesta.id, estado: respuesta.status, urlPago: respuesta.url };
}

export async function consultarCobro(id: string): Promise<DetalleCobro> {
  const body = await solicitar(`/transaction/${encodeURIComponent(id)}`);
  const detalle = detalleCobroSchema.parse(body);

  return {
    id: detalle.id ?? id,
    estado: detalle.status,
    pagado: detalle.status === "success",
    orden: detalle.order ?? null,
    email: detalle.email,
    descripcion: detalle.subject,
    monto: detalle.amount,
    creadoEn: detalle.created_at ?? null,
    medioPago: detalle.payment?.media ?? null,
  };
}
