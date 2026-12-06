import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { z } from "zod";
import type { Evento, Factura } from "@/lib/cobranza/modelo";
import { databaseEnv } from "@/lib/env";

export async function listarFacturas(): Promise<Factura[]> {
  return leerFacturas(null);
}

export async function obtenerFactura(id: string): Promise<Factura | undefined> {
  const [factura] = await leerFacturas(id);
  return factura;
}

export async function guardarFactura(factura: Factura): Promise<void> {
  const sql = conexion();
  await sql.transaction([
    sql`
      INSERT INTO facturas (id, folio, cliente_nombre, cliente_tipo, monto,
                            emitida_el, estado, payku_id, url_pago)
      VALUES (${factura.id}, ${factura.folio}, ${factura.cliente.nombre},
              ${factura.cliente.tipo}, ${factura.monto}, ${factura.emitidaEl},
              ${factura.estado}, ${factura.paykuId}, ${factura.urlPago})
    `,
    ...factura.historial.map((evento) => insertarEvento(factura.id, evento)),
  ]);
}

export async function agregarEvento(facturaId: string, evento: Evento): Promise<void> {
  await insertarEvento(facturaId, evento);
}

export async function marcarPagada(facturaId: string, fecha: string): Promise<void> {
  await conexion()`
    WITH pagada AS (
      UPDATE facturas SET estado = 'pagada'
      WHERE id = ${facturaId} AND estado <> 'pagada'
      RETURNING id
    )
    INSERT INTO eventos (factura_id, fecha, tipo, origen)
    SELECT id, ${fecha}, 'pago', 'agente' FROM pagada
  `;
}

export async function leerConfiguracion(): Promise<Record<string, string>> {
  const filas = await conexion()`SELECT clave, valor FROM ajustes`;
  return Object.fromEntries(
    filas.map((fila) => {
      const { clave, valor } = filaAjuste.parse(fila);
      return [clave, valor];
    }),
  );
}

// Reemplaza la configuración completa: lo que no venga queda borrado, que es lo
// que espera quien vacía un campo en el formulario.
export async function guardarConfiguracion(
  valores: Record<string, string>,
): Promise<void> {
  const sql = conexion();
  await sql.transaction([
    sql`DELETE FROM ajustes`,
    ...Object.entries(valores)
      .toSorted(([una], [otra]) => una.localeCompare(otra))
      .map(([clave, valor]) => sql`INSERT INTO ajustes (clave, valor) VALUES (${clave}, ${valor})`),
  ]);
}

let cliente: NeonQueryFunction<false, false> | undefined;

function conexion(): NeonQueryFunction<false, false> {
  cliente ??= neon(databaseEnv().DATABASE_URL);
  return cliente;
}

function insertarEvento(facturaId: string, evento: Evento) {
  return conexion()`
    INSERT INTO eventos (factura_id, fecha, tipo, origen, hito, mensaje)
    VALUES (${facturaId}, ${evento.fecha}, ${evento.tipo}, ${evento.origen},
            ${evento.hito ?? null}, ${evento.mensaje ?? null})
    ON CONFLICT (factura_id, hito) WHERE hito IS NOT NULL DO NOTHING
  `;
}

const filaAjuste = z.object({ clave: z.string(), valor: z.string() });

const filaFactura = z.object({
  id: z.string(),
  folio: z.string(),
  cliente_nombre: z.string(),
  cliente_tipo: z.enum(["privado", "estado"]),
  monto: z.number().int(),
  emitida_el: z.iso.date(),
  estado: z.enum(["en_cobro_automatico", "pagada"]),
  payku_id: z.string(),
  url_pago: z.string(),
});

const filaEvento = z.object({
  factura_id: z.string(),
  fecha: z.iso.datetime(),
  tipo: z.enum(["recordatorio", "pago"]),
  origen: z.enum(["agente", "dueño"]),
  hito: z.enum(["ingreso", "D-7", "D-2"]).nullable(),
  mensaje: z.string().nullable(),
});

async function leerFacturas(id: string | null): Promise<Factura[]> {
  const sql = conexion();
  const [facturas, eventos] = await sql.transaction(
    [
      sql`
        SELECT id, folio, cliente_nombre, cliente_tipo, monto,
               emitida_el::text AS emitida_el, estado, payku_id, url_pago
        FROM facturas
        WHERE ${id}::text IS NULL OR id = ${id}
        ORDER BY emitida_el DESC, folio
      `,
      sql`
        SELECT factura_id,
               to_char(fecha AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS fecha,
               tipo, origen, hito, mensaje
        FROM eventos
        WHERE ${id}::text IS NULL OR factura_id = ${id}
        ORDER BY fecha, id
      `,
    ],
    { readOnly: true },
  );

  const historiales = Map.groupBy(
    eventos.map((fila) => filaEvento.parse(fila)),
    (evento) => evento.factura_id,
  );

  return facturas.map((fila) => {
    const factura = filaFactura.parse(fila);
    return aFactura(factura, historiales.get(factura.id) ?? []);
  });
}

function aFactura(
  fila: z.output<typeof filaFactura>,
  eventos: z.output<typeof filaEvento>[],
): Factura {
  return {
    id: fila.id,
    folio: fila.folio,
    cliente: { nombre: fila.cliente_nombre, tipo: fila.cliente_tipo },
    monto: fila.monto,
    emitidaEl: fila.emitida_el,
    estado: fila.estado,
    paykuId: fila.payku_id,
    urlPago: fila.url_pago,
    historial: eventos.map(({ fecha, tipo, origen, hito, mensaje }) => ({
      fecha,
      tipo,
      origen,
      ...(hito && { hito }),
      ...(mensaje !== null && { mensaje }),
    })),
  };
}
