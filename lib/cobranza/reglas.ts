import type {
  Factura,
  Hito,
  Recordatorio,
  TipoCliente,
} from "@/lib/cobranza/modelo";

const MS_POR_DIA = 86_400_000;

const PLAZO_DIAS: Record<TipoCliente, number> = { privado: 30, estado: 60 };

const HITOS_PREVENTIVOS: { hito: Hito; diasAntes: number }[] = [
  { hito: "D-7", diasAntes: 7 },
  { hito: "D-2", diasAntes: 2 },
];

const SECUENCIA: Hito[] = ["ingreso", ...HITOS_PREVENTIVOS.map(({ hito }) => hito)];

export type EstadoDePaso = "enviado" | "en_curso" | "programado" | "omitido";

export type PasoDeCobro = {
  hito: Hito;
  fecha: string;
  estado: EstadoDePaso;
};

export function planificarRecordatorios(
  facturas: Factura[],
  hoy: string,
): Recordatorio[] {
  return facturas
    .filter((factura) => factura.estado === "en_cobro_automatico")
    .flatMap((factura) => {
      const hito = hitoVigente(factura, hoy);
      if (!hito || yaEnviado(factura, hito)) return [];
      return [{ facturaId: factura.id, hito }];
    });
}

export function secuenciaDeCobro(factura: Factura, hoy: string): PasoDeCobro[] {
  const enCurso = planificarRecordatorios([factura], hoy).at(0)?.hito;

  return SECUENCIA.map((hito) => {
    const fecha = fechaDeHito(factura, hito);
    return {
      hito,
      fecha,
      estado: yaEnviado(factura, hito)
        ? "enviado"
        : hito === enCurso
          ? "en_curso"
          : fecha > hoy
            ? "programado"
            : "omitido",
    };
  });
}

export function coincideDueno(nombre: string, configurado: string): boolean {
  return normalizarNombre(nombre) === normalizarNombre(configurado);
}

export function vencimiento(factura: Factura): string {
  return sumarDias(factura.emitidaEl, PLAZO_DIAS[factura.cliente.tipo]);
}

// Positivo cuando la factura ya venció, negativo mientras queda plazo.
export function diasDeAtraso(factura: Factura, hoy: string): number {
  return diasEntre(vencimiento(factura), hoy);
}

function fechaDeHito(factura: Factura, hito: Hito): string {
  const preventivo = HITOS_PREVENTIVOS.find((paso) => paso.hito === hito);
  return preventivo
    ? sumarDias(vencimiento(factura), -preventivo.diasAntes)
    : factura.emitidaEl;
}

function hitoVigente(factura: Factura, hoy: string): Hito | undefined {
  const vence = vencimiento(factura);
  if (hoy > vence) return undefined;

  return HITOS_PREVENTIVOS.filter(
    ({ diasAntes }) => sumarDias(vence, -diasAntes) <= hoy,
  ).at(-1)?.hito;
}

function yaEnviado(factura: Factura, hito: Hito): boolean {
  return factura.historial.some((evento) => evento.hito === hito);
}

function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / MS_POR_DIA);
}

function sumarDias(fecha: string, dias: number): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

function normalizarNombre(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}
