import { neon } from "@neondatabase/serverless";
import { databaseEnv } from "@/lib/env";

async function main() {
  const sql = neon(databaseEnv().DATABASE_URL);

  await sql.transaction([
    sql`
      CREATE TABLE IF NOT EXISTS facturas (
        id             text PRIMARY KEY,
        folio          text NOT NULL,
        cliente_nombre text NOT NULL,
        cliente_tipo   text NOT NULL CHECK (cliente_tipo IN ('privado', 'estado')),
        monto          integer NOT NULL CHECK (monto > 0),
        emitida_el     date NOT NULL,
        estado         text NOT NULL CHECK (estado IN ('en_cobro_automatico', 'pagada')),
        payku_id       text NOT NULL,
        url_pago       text NOT NULL
      )
    `,
    sql`
      CREATE TABLE IF NOT EXISTS eventos (
        id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        factura_id text NOT NULL REFERENCES facturas (id) ON DELETE CASCADE,
        fecha      timestamptz NOT NULL,
        tipo       text NOT NULL CHECK (tipo IN ('recordatorio', 'pago')),
        origen     text NOT NULL CHECK (origen IN ('agente', 'dueño')),
        hito       text CHECK (hito IN ('ingreso', 'D-7', 'D-2')),
        mensaje    text
      )
    `,
    sql`
      CREATE UNIQUE INDEX IF NOT EXISTS eventos_un_hito_por_factura
        ON eventos (factura_id, hito) WHERE hito IS NOT NULL
    `,
    sql`
      CREATE TABLE IF NOT EXISTS ajustes (
        clave  text PRIMARY KEY,
        valor  text NOT NULL
      )
    `,
  ]);

  console.log("Esquema listo: tablas facturas, eventos y ajustes");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
