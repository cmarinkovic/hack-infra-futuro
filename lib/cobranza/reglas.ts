import type {
  Factura,
  Hito,
  Recordatorio,
  TipoCliente,
} from "@/lib/cobranza/modelo";

const PLAZO_DIAS: Record<TipoCliente, number> = { privado: 30, estado: 60 };

const HITOS_PREVENTIVOS: { hito: Hito; diasAntes: number }[] = [
  { hito: "D-7", diasAntes: 7 },
  { hito: "D-2", diasAntes: 2 },
];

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

export function coincideDueno(nombre: string, configurado: string): boolean {
  return normalizarNombre(nombre) === normalizarNombre(configurado);
}

export function vencimiento(factura: Factura): string {
  return sumarDias(factura.emitidaEl, PLAZO_DIAS[factura.cliente.tipo]);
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
