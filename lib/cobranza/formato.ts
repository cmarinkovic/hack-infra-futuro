const ZONA = "America/Santiago";

const PESOS = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" });
const MES = new Intl.DateTimeFormat("es-CL", { month: "long", timeZone: "UTC" });
const HORA = new Intl.DateTimeFormat("es-CL", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: ZONA,
});

export function formatearMonto(monto: number): string {
  return PESOS.format(monto);
}

export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.slice(0, 10).split("-");
  return `${dia}-${mes}-${anio}`;
}

export function formatearMes(fecha: string): string {
  return MES.format(new Date(`${fecha.slice(0, 10)}T12:00:00Z`));
}

export function formatearHora(instante: string): string {
  return HORA.format(new Date(instante));
}
