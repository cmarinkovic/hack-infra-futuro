import assert from "node:assert/strict";
import { test } from "node:test";
import type { Factura } from "@/lib/cobranza/modelo";
import { borradorDeRecordatorio } from "@/lib/redactor";

function factura(cambios: Partial<Factura> = {}): Factura {
  return {
    id: "factura-1111",
    folio: "1111",
    cliente: { nombre: "Constructora X", tipo: "privado" },
    monto: 1_000_000,
    emitidaEl: "2026-09-10",
    estado: "en_cobro_automatico",
    paykuId: "trx1",
    urlPago: "https://des.payku.cl/pagar/trx1",
    historial: [],
    ...cambios,
  };
}

// Emitida el 10 de septiembre, cliente privado: vence el 10 de octubre.
test("antes del vencimiento el borrador anuncia los días que faltan", () => {
  const borrador = borradorDeRecordatorio(factura(), "2026-10-08");

  assert.match(borrador, /vence el 10-10-2026/);
  assert.match(borrador, /en 2 días/);
});

test("después del vencimiento el borrador habla del atraso, no de días por vencer", () => {
  const borrador = borradorDeRecordatorio(factura(), "2026-12-06");

  assert.match(borrador, /venció el 10-10-2026/);
  assert.match(borrador, /57 días de atraso/);
  assert.doesNotMatch(borrador, /en 2 días/);
});

test("un día de atraso se escribe en singular", () => {
  assert.match(borradorDeRecordatorio(factura(), "2026-10-11"), /1 día de atraso/);
});
