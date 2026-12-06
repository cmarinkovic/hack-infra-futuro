const PESOS = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" });

export function formatearMonto(monto: number): string {
  return PESOS.format(monto);
}

export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.slice(0, 10).split("-");
  return `${dia}-${mes}-${anio}`;
}
