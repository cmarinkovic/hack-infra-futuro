import {
  formatearFecha,
  formatearHora,
  formatearMes,
  formatearMonto,
} from "@/lib/cobranza/formato";
import type { Evento, Factura, Hito } from "@/lib/cobranza/modelo";
import { vencimiento } from "@/lib/cobranza/reglas";

export type Tramo = "al_dia" | "leve" | "medio" | "riesgo" | "critico";

export type TonoDePlazo = "pagada" | "por_vencer" | "atrasada" | "critica";

export type FacturaEnVista = {
  id: string;
  folio: string;
  cliente: string;
  esDelEstado: boolean;
  monto: number;
  montoTexto: string;
  emitidaTexto: string;
  venceTexto: string;
  diasDeAtraso: number;
  pagada: boolean;
  vencida: boolean;
  plazoTexto: string;
  tonoDePlazo: TonoDePlazo;
  tramo: Tramo;
  ultimoMovimiento: string;
  urlPago: string;
};

export type MovimientoEnVista = {
  fechaTexto: string;
  horaTexto: string;
  texto: string;
  montoTexto?: string;
  tipo: Evento["tipo"];
};

export type MensajeEnVista = {
  facturaId: string;
  cliente: string;
  motivo: string;
  fechaTexto: string;
  horaTexto: string;
};

export type PagoEnVista = {
  facturaId: string;
  cliente: string;
  folio: string;
  fechaTexto: string;
  monto: number;
  montoTexto: string;
};

export type ResumenDeCartera = {
  porCobrarTexto: string;
  enCobro: number;
  vencidas: number;
  mensajesHoy: number;
  recuperadoTexto: string;
  pagos: number;
  mesTexto: string;
};

const MS_POR_DIA = 86_400_000;

const DIAS_MAXIMOS_POR_TRAMO: { tramo: Tramo; hasta: number }[] = [
  { tramo: "al_dia", hasta: 0 },
  { tramo: "leve", hasta: 30 },
  { tramo: "medio", hasta: 60 },
  { tramo: "riesgo", hasta: 90 },
  { tramo: "critico", hasta: Number.POSITIVE_INFINITY },
];

const DIAS_DE_ALERTA = 60;

const MOTIVO_POR_HITO: Record<Hito, string> = {
  ingreso: "Factura enviada con el link de pago",
  "D-7": "Aviso automático: vence en 7 días",
  "D-2": "Aviso automático: vence en 2 días",
};

export const TRAMOS: { tramo: Tramo; etiqueta: string; descripcion: string }[] = [
  {
    tramo: "al_dia",
    etiqueta: "Al día",
    descripcion: "Aún no vencen. El agente avisa 7 y 2 días antes.",
  },
  {
    tramo: "leve",
    etiqueta: "Atraso leve",
    descripcion: "Vencidas hace menos de 30 días.",
  },
  { tramo: "medio", etiqueta: "Atraso medio", descripcion: "Entre 31 y 60 días." },
  { tramo: "riesgo", etiqueta: "En riesgo", descripcion: "Entre 61 y 90 días." },
  { tramo: "critico", etiqueta: "Crítico", descripcion: "Más de 90 días." },
];

export function describirFactura(factura: Factura, hoy: string): FacturaEnVista {
  const dias = diasDeAtraso(factura, hoy);
  const pagada = factura.estado === "pagada";
  const vencida = !pagada && dias > 0;

  return {
    id: factura.id,
    folio: factura.folio,
    cliente: factura.cliente.nombre,
    esDelEstado: factura.cliente.tipo === "estado",
    monto: factura.monto,
    montoTexto: formatearMonto(factura.monto),
    emitidaTexto: formatearFecha(factura.emitidaEl),
    venceTexto: `${vencida ? "venció" : "vence"} el ${formatearFecha(vencimiento(factura))}`,
    diasDeAtraso: dias,
    pagada,
    vencida,
    plazoTexto: textoDePlazo(dias, pagada),
    tonoDePlazo: pagada
      ? "pagada"
      : dias >= DIAS_DE_ALERTA
        ? "critica"
        : dias > 0
          ? "atrasada"
          : "por_vencer",
    tramo: tramoDeMora(dias),
    ultimoMovimiento: ultimoMovimiento(factura),
    urlPago: factura.urlPago,
  };
}

export function diasDeAtraso(factura: Factura, hoy: string): number {
  return diasEntre(vencimiento(factura), hoy);
}

export function tramoDeMora(diasDeAtraso: number): Tramo {
  const tramo = DIAS_MAXIMOS_POR_TRAMO.find(({ hasta }) => diasDeAtraso <= hasta);
  return tramo?.tramo ?? "critico";
}

export function resumenDeCartera(facturas: Factura[], hoy: string): ResumenDeCartera {
  const enCobro = facturas.filter((factura) => factura.estado !== "pagada");
  const mes = hoy.slice(0, "YYYY-MM".length);
  const pagosDelMes = eventos(facturas).filter(
    ({ evento }) => evento.tipo === "pago" && evento.fecha.startsWith(mes),
  );

  return {
    porCobrarTexto: formatearMonto(sumar(enCobro.map((factura) => factura.monto))),
    enCobro: enCobro.length,
    vencidas: enCobro.filter((factura) => diasDeAtraso(factura, hoy) > 0).length,
    mensajesHoy: eventos(facturas).filter(
      ({ evento }) => evento.tipo === "recordatorio" && evento.fecha.startsWith(hoy),
    ).length,
    recuperadoTexto: formatearMonto(
      sumar(pagosDelMes.map(({ factura }) => factura.monto)),
    ),
    pagos: pagosDelMes.length,
    mesTexto: formatearMes(hoy),
  };
}

export function distribucionPorTramo(
  facturas: Factura[],
  hoy: string,
): { tramo: Tramo; monto: number }[] {
  const enCobro = facturas.filter((factura) => factura.estado !== "pagada");

  return TRAMOS.map(({ tramo }) => ({
    tramo,
    monto: sumar(
      enCobro
        .filter((factura) => tramoDeMora(diasDeAtraso(factura, hoy)) === tramo)
        .map((factura) => factura.monto),
    ),
  }));
}

export function mensajesRecientes(facturas: Factura[]): MensajeEnVista[] {
  return eventos(facturas)
    .filter(({ evento }) => evento.tipo === "recordatorio")
    .map(({ factura, evento }) => ({
      facturaId: factura.id,
      cliente: factura.cliente.nombre,
      motivo: describirEvento(evento),
      fechaTexto: formatearFecha(evento.fecha),
      horaTexto: formatearHora(evento.fecha),
    }));
}

export function pagosRecibidos(facturas: Factura[]): PagoEnVista[] {
  return eventos(facturas)
    .filter(({ evento }) => evento.tipo === "pago")
    .map(({ factura, evento }) => ({
      facturaId: factura.id,
      cliente: factura.cliente.nombre,
      folio: factura.folio,
      fechaTexto: formatearFecha(evento.fecha),
      monto: factura.monto,
      montoTexto: formatearMonto(factura.monto),
    }));
}

export function historialEnVista(factura: Factura): MovimientoEnVista[] {
  return [...factura.historial]
    .sort((uno, otro) => otro.fecha.localeCompare(uno.fecha))
    .map((evento) => ({
      fechaTexto: formatearFecha(evento.fecha),
      horaTexto: formatearHora(evento.fecha),
      texto: describirEvento(evento),
      tipo: evento.tipo,
      ...(evento.tipo === "pago" && { montoTexto: `+${formatearMonto(factura.monto)}` }),
    }));
}

export function describirEvento(evento: Evento): string {
  if (evento.tipo === "pago") return "Pago confirmado por Payku";
  if (evento.origen === "dueño") return "Recordatorio manual por Telegram";
  if (!evento.hito) return "El cliente pidió sus links de pago";
  return MOTIVO_POR_HITO[evento.hito];
}

function textoDePlazo(diasDeAtraso: number, pagada: boolean): string {
  if (pagada) return "Pagada";
  if (diasDeAtraso > 0) return `${enDias(diasDeAtraso)} de atraso`;
  if (diasDeAtraso === 0) return "Vence hoy";
  return `Vence en ${enDias(-diasDeAtraso)}`;
}

function enDias(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? "día" : "días"}`;
}

function ultimoMovimiento(factura: Factura): string {
  const ultimo = [...factura.historial].sort((uno, otro) =>
    uno.fecha.localeCompare(otro.fecha),
  );
  const evento = ultimo.at(-1);
  return evento ? describirEvento(evento) : "Sin movimientos todavía";
}

function eventos(facturas: Factura[]): { factura: Factura; evento: Evento }[] {
  return facturas
    .flatMap((factura) => factura.historial.map((evento) => ({ factura, evento })))
    .sort((uno, otro) => otro.evento.fecha.localeCompare(uno.evento.fecha));
}

function diasEntre(desde: string, hasta: string): number {
  return Math.round(
    (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / MS_POR_DIA,
  );
}

function sumar(montos: number[]): number {
  return montos.reduce((total, monto) => total + monto, 0);
}
