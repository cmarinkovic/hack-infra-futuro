export type TipoCliente = "privado" | "estado";

export type Hito = "ingreso" | "D-7" | "D-2";

export type Evento = {
  fecha: string;
  tipo: "recordatorio" | "pago";
  origen: "agente" | "dueño";
  hito?: Hito;
  mensaje?: string;
};

export type Factura = {
  id: string;
  folio: string;
  cliente: { nombre: string; tipo: TipoCliente };
  monto: number;
  emitidaEl: string;
  estado: "en_cobro_automatico" | "pagada";
  paykuId: string;
  urlPago: string;
  historial: Evento[];
};

export type Recordatorio = {
  facturaId: string;
  hito: Hito;
};
