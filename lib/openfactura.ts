import { z } from "zod";
import { openfacturaEnv } from "@/lib/env";

export class OpenFacturaError extends Error {
  constructor(
    readonly httpStatus: number,
    readonly detalle: string,
  ) {
    super(`OpenFactura respondió ${httpStatus}: ${detalle}`);
    this.name = "OpenFacturaError";
  }
}

export type DocumentoEmitido = {
  folio: string;
  rutReceptor: string;
  nombreReceptor: string;
  emitidaEl: string;
  monto: number;
};

const TIPO_FACTURA_ELECTRONICA = 33;

// Actividad económica "ADMINISTRACION PUBLICA EN GENERAL": marca al cliente como
// del Estado, con 60 días de plazo (ver docs/investigacion-sii.md).
const CODIGO_ADMINISTRACION_PUBLICA = 841100;

const documentoSchema = z.object({
  Folio: z.coerce.string(),
  RUTRecep: z.coerce.string(),
  DV: z.coerce.string().optional(),
  RznSocRecep: z.string(),
  FchEmis: z.iso.date(),
  MntTotal: z.coerce.number().int().positive(),
});

const listadoSchema = z.union([
  z.object({ data: z.array(z.unknown()) }).transform(({ data }) => data),
  z.array(z.unknown()),
]);

const fichaSchema = z.object({
  actividades: z.array(z.object({ codigo: z.coerce.number() })),
});

export function partirRut(rut: string): { numero: string; dv: string } {
  const [numero = "", dv = ""] = rut.trim().split("-");
  return { numero, dv: dv.toLowerCase() };
}

export async function listarFacturasEmitidas(filtro: {
  rutReceptor: string;
  folio?: string;
}): Promise<DocumentoEmitido[]> {
  const { numero } = partirRut(filtro.rutReceptor);

  const cuerpo = await solicitar("/v2/dte/document/issued", {
    method: "POST",
    body: JSON.stringify({
      TipoDTE: { eq: TIPO_FACTURA_ELECTRONICA },
      RUTRecep: { eq: numero },
      ...(filtro.folio && { Folio: { eq: Number(filtro.folio) } }),
      Page: "1",
    }),
  });

  return listadoSchema
    .parse(cuerpo)
    .map((fila) => documentoSchema.safeParse(fila).data)
    .filter((documento) => documento !== undefined)
    .map((documento) => ({
      folio: documento.Folio,
      rutReceptor: documento.DV ? `${documento.RUTRecep}-${documento.DV}` : documento.RUTRecep,
      nombreReceptor: documento.RznSocRecep,
      emitidaEl: documento.FchEmis,
      monto: documento.MntTotal,
    }))
    .filter(
      (documento) =>
        partirRut(documento.rutReceptor).numero === numero &&
        (!filtro.folio || documento.folio === filtro.folio),
    )
    .toSorted((uno, otro) => uno.folio.localeCompare(otro.folio));
}

// La ficha del contribuyente es un extra: si OpenFactura no responde o cambia el
// formato, el cliente entra como privado y el dueño lo corrige en la factura.
export async function esOrganismoPublico(rut: string): Promise<boolean> {
  const { numero, dv } = partirRut(rut);
  const cuerpo = await solicitar(`/v2/dte/taxpayer/${numero}-${dv}`).catch(() => null);
  const ficha = fichaSchema.safeParse(cuerpo);

  return (
    ficha.success &&
    ficha.data.actividades.some(({ codigo }) => codigo === CODIGO_ADMINISTRACION_PUBLICA)
  );
}

async function solicitar(ruta: string, init: RequestInit = {}): Promise<unknown> {
  const { OPENFACTURA_BASE_URL, OPENFACTURA_API_KEY } = openfacturaEnv();

  const respuesta = await fetch(`${OPENFACTURA_BASE_URL}${ruta}`, {
    ...init,
    headers: {
      apikey: OPENFACTURA_API_KEY,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
  });

  const cuerpo: unknown = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    throw new OpenFacturaError(respuesta.status, JSON.stringify(cuerpo));
  }

  return cuerpo;
}
