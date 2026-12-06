import assert from "node:assert/strict";
import { neon } from "@neondatabase/serverless";
import type { Factura } from "@/lib/cobranza/modelo";
import { agregarEvento, guardarFactura, marcarPagada, obtenerFactura } from "@/lib/db";
import { clienteDemoEnv, databaseEnv } from "@/lib/env";
import { enviarMensaje } from "@/lib/mensajero";
import { redactarRecordatorio } from "@/lib/redactor";

const prueba: Factura = {
  id: `prueba-${Date.now()}`,
  folio: "9999",
  cliente: { nombre: "Ferretería Sur", tipo: "privado" },
  monto: 150_000,
  emitidaEl: "2026-12-01",
  estado: "en_cobro_automatico",
  paykuId: "trx-prueba",
  urlPago: "https://des.payku.cl/pagar/prueba",
  historial: [
    { fecha: "2026-12-01T12:00:00.000Z", tipo: "recordatorio", origen: "agente", hito: "ingreso" },
  ],
};

async function probarDb() {
  await guardarFactura(prueba);
  try {
    const d7 = { fecha: "2026-12-24T12:00:00.000Z", tipo: "recordatorio", origen: "agente", hito: "D-7" } as const;
    await agregarEvento(prueba.id, d7);
    await agregarEvento(prueba.id, d7);
    await marcarPagada(prueba.id, "2026-12-26T15:00:00.000Z");
    await marcarPagada(prueba.id, "2026-12-27T15:00:00.000Z");

    const leida = await obtenerFactura(prueba.id);
    assert.equal(leida?.estado, "pagada");
    assert.deepEqual(
      leida?.historial.map((evento) => evento.hito ?? evento.tipo),
      ["ingreso", "D-7", "pago"],
    );
    console.log("db: ok (D-7 y pago quedaron una sola vez)");
  } finally {
    await neon(databaseEnv().DATABASE_URL)`DELETE FROM facturas WHERE id = ${prueba.id}`;
  }
}

async function probarRedactor() {
  console.log(await redactarRecordatorio(prueba, "D-7"));
}

async function probarTelegram() {
  const texto = await redactarRecordatorio(prueba, "D-7");
  await enviarMensaje(clienteDemoEnv().DEMO_CLIENTE_TELEGRAM_CHAT_ID, texto);
  console.log("telegram: mensaje enviado al cliente demo");
}

const pruebas: Record<string, () => Promise<void>> = {
  db: probarDb,
  redactor: probarRedactor,
  telegram: probarTelegram,
};

const [nombre = ""] = process.argv.slice(2);
const probar = pruebas[nombre];

if (!probar) {
  console.error(`Uso: npm run cobranza:demo -- ${Object.keys(pruebas).join(" | ")}`);
  process.exitCode = 1;
} else {
  probar().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
