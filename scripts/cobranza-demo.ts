import assert from "node:assert/strict";
import { neon } from "@neondatabase/serverless";
import {
  confirmarPago,
  ejecutarTick,
  enviarRecordatorioManual,
  idDeFactura,
  registrarFactura,
} from "@/lib/cobranza/acciones";
import type { Factura } from "@/lib/cobranza/modelo";
import { agregarEvento, guardarFactura, marcarPagada, obtenerFactura } from "@/lib/db";
import { leerAjustes } from "@/lib/ajustes";
import { databaseEnv } from "@/lib/env";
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
  await enviarMensaje((await leerAjustes()).clienteTelegramChatId, texto);
  console.log("telegram: mensaje enviado al cliente demo");
}

async function probarAcciones() {
  const ahora = () => new Date().toISOString();
  const folio = `prueba-${Date.now()}`;
  const id = idDeFactura(folio);
  try {
    await registrarFactura(
      {
        folio,
        cliente: { nombre: "Ferretería Sur", tipo: "privado" },
        monto: 150_000,
        emitidaEl: "2026-12-01",
      },
      ahora(),
    );

    const primero = await ejecutarTick({ hoy: "2026-12-24", ahora: ahora() });
    assert.deepEqual(
      primero.enviados.filter((r) => r.facturaId === id),
      [{ facturaId: id, hito: "D-7" }],
    );
    assert.deepEqual(primero.fallidos, []);

    const segundo = await ejecutarTick({ hoy: "2026-12-24", ahora: ahora() });
    assert.equal(segundo.enviados.some((r) => r.facturaId === id), false);

    await enviarRecordatorioManual(
      { facturaId: id, cuerpo: "Hola, le escribimos de Ferretería Sur para recordarle esta factura." },
      ahora(),
    );
    await confirmarPago(id, ahora());

    const factura = await obtenerFactura(id);
    assert.equal(factura?.estado, "en_cobro_automatico");
    assert.deepEqual(
      factura?.historial.map((evento) => `${evento.origen}:${evento.hito ?? "manual"}`),
      ["agente:ingreso", "agente:D-7", "dueño:manual"],
    );
    console.log("acciones: ok (ingreso, D-7 una sola vez, manual; sin pago todavía)");
  } finally {
    await neon(databaseEnv().DATABASE_URL)`DELETE FROM facturas WHERE id = ${id}`;
  }
}

const pruebas: Record<string, () => Promise<void>> = {
  db: probarDb,
  redactor: probarRedactor,
  telegram: probarTelegram,
  acciones: probarAcciones,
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
