import assert from "node:assert/strict";
import { test } from "node:test";
import type { Evento, Factura } from "@/lib/cobranza/modelo";
import {
  coincideDueno,
  planificarRecordatorios,
  secuenciaDeCobro,
} from "@/lib/cobranza/reglas";

function factura(cambios: Partial<Factura> = {}): Factura {
  return {
    id: "f1",
    folio: "1001",
    cliente: { nombre: "Ferretería Sur", tipo: "privado" },
    monto: 150_000,
    emitidaEl: "2026-12-01",
    estado: "en_cobro_automatico",
    paykuId: "trx1",
    urlPago: "https://des.payku.cl/pagar/trx1",
    historial: [],
    ...cambios,
  };
}

test("privado emitida el 1 de diciembre recibe D-7 el 24", () => {
  assert.deepEqual(planificarRecordatorios([factura()], "2026-12-24"), [
    { facturaId: "f1", hito: "D-7" },
  ]);
});

test("privado no recibe nada el día antes de D-7", () => {
  assert.deepEqual(planificarRecordatorios([factura()], "2026-12-23"), []);
});

test("cliente del Estado no recibe D-7 el 24, porque vence el 30 de enero", () => {
  const delEstado = factura({ cliente: { nombre: "Registro Civil", tipo: "estado" } });
  assert.deepEqual(planificarRecordatorios([delEstado], "2026-12-24"), []);
  assert.deepEqual(planificarRecordatorios([delEstado], "2027-01-23"), [
    { facturaId: "f1", hito: "D-7" },
  ]);
});

const enviadoD7: Evento = {
  fecha: "2026-12-24T12:00:00.000Z",
  tipo: "recordatorio",
  origen: "agente",
  hito: "D-7",
};

test("con D-7 ya enviado no se repite, y D-2 llega el 29", () => {
  const conD7 = factura({ historial: [enviadoD7] });
  assert.deepEqual(planificarRecordatorios([conD7], "2026-12-25"), []);
  assert.deepEqual(planificarRecordatorios([conD7], "2026-12-29"), [
    { facturaId: "f1", hito: "D-2" },
  ]);
});

test("saltar varios días envía solo el hito más reciente", () => {
  assert.deepEqual(planificarRecordatorios([factura()], "2026-12-30"), [
    { facturaId: "f1", hito: "D-2" },
  ]);
});

test("con D-2 enviado no vuelve a D-7 aunque nunca se haya enviado", () => {
  const conD2 = factura({ historial: [{ ...enviadoD7, hito: "D-2" }] });
  assert.deepEqual(planificarRecordatorios([conD2], "2026-12-30"), []);
});

test("factura pagada no recibe recordatorios", () => {
  assert.deepEqual(
    planificarRecordatorios([factura({ estado: "pagada" })], "2026-12-24"),
    [],
  );
});

test("después del vencimiento ya no hay preventivos", () => {
  assert.deepEqual(planificarRecordatorios([factura()], "2027-01-01"), []);
});

const enviadoIngreso: Evento = {
  fecha: "2026-12-01T12:00:00.000Z",
  tipo: "recordatorio",
  origen: "agente",
  hito: "ingreso",
};

test("la secuencia muestra el ingreso enviado y los preventivos programados", () => {
  assert.deepEqual(
    secuenciaDeCobro(factura({ historial: [enviadoIngreso] }), "2026-12-02"),
    [
      { hito: "ingreso", fecha: "2026-12-01", estado: "enviado" },
      { hito: "D-7", fecha: "2026-12-24", estado: "programado" },
      { hito: "D-2", fecha: "2026-12-29", estado: "programado" },
    ],
  );
});

test("el día de D-7 ese paso queda en curso", () => {
  assert.deepEqual(
    secuenciaDeCobro(factura({ historial: [enviadoIngreso] }), "2026-12-24"),
    [
      { hito: "ingreso", fecha: "2026-12-01", estado: "enviado" },
      { hito: "D-7", fecha: "2026-12-24", estado: "en_curso" },
      { hito: "D-2", fecha: "2026-12-29", estado: "programado" },
    ],
  );
});

test("saltar hasta D-2 deja a D-7 omitido", () => {
  assert.deepEqual(
    secuenciaDeCobro(factura({ historial: [enviadoIngreso] }), "2026-12-30"),
    [
      { hito: "ingreso", fecha: "2026-12-01", estado: "enviado" },
      { hito: "D-7", fecha: "2026-12-24", estado: "omitido" },
      { hito: "D-2", fecha: "2026-12-29", estado: "en_curso" },
    ],
  );
});

test("una factura pagada no deja ningún paso en curso", () => {
  const pagada = factura({ estado: "pagada", historial: [enviadoIngreso] });

  assert.deepEqual(
    secuenciaDeCobro(pagada, "2026-12-30").map((paso) => paso.estado),
    ["enviado", "omitido", "omitido"],
  );
});

test("el nombre del dueño coincide sin importar mayúsculas, tildes ni espacios", () => {
  assert.equal(coincideDueno("ferreteria sur", "Ferretería Sur"), true);
  assert.equal(coincideDueno("  FERRETERÍA   SUR ", "Ferretería Sur"), true);
});

test("un nombre distinto o parcial no coincide", () => {
  assert.equal(coincideDueno("Ferretería Norte", "Ferretería Sur"), false);
  assert.equal(coincideDueno("Ferretería", "Ferretería Sur"), false);
});
