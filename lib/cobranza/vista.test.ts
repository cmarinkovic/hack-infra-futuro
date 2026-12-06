import assert from "node:assert/strict";
import { test } from "node:test";
import type { Evento, Factura } from "@/lib/cobranza/modelo";
import {
  describirFactura,
  distribucionPorTramo,
  historialEnVista,
  mensajesRecientes,
  pagosRecibidos,
  resumenDeCartera,
  tramoDeMora,
} from "@/lib/cobranza/vista";

function factura(cambios: Partial<Factura> = {}): Factura {
  return {
    id: "factura-1001",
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

const ingreso: Evento = {
  fecha: "2026-12-01T13:05:00.000Z",
  tipo: "recordatorio",
  origen: "agente",
  hito: "ingreso",
};

const pago: Evento = {
  fecha: "2026-12-20T18:40:00.000Z",
  tipo: "pago",
  origen: "agente",
};

test("los tramos de mora cortan en 0, 30, 60 y 90 días", () => {
  assert.equal(tramoDeMora(-5), "al_dia");
  assert.equal(tramoDeMora(0), "al_dia");
  assert.equal(tramoDeMora(1), "leve");
  assert.equal(tramoDeMora(30), "leve");
  assert.equal(tramoDeMora(31), "medio");
  assert.equal(tramoDeMora(60), "medio");
  assert.equal(tramoDeMora(61), "riesgo");
  assert.equal(tramoDeMora(90), "riesgo");
  assert.equal(tramoDeMora(91), "critico");
});

test("una factura privada emitida el 1 de diciembre vence el 31 y avisa el plazo", () => {
  const vista = describirFactura(factura(), "2026-12-24");

  assert.equal(vista.diasDeAtraso, -7);
  assert.equal(vista.plazoTexto, "Vence en 7 días");
  assert.equal(vista.venceTexto, "vence el 31-12-2026");
  assert.equal(vista.tonoDePlazo, "por_vencer");
  assert.equal(vista.vencida, false);
});

test("a los 60 días de atraso el plazo se marca como crítico", () => {
  const vista = describirFactura(factura(), "2027-03-01");

  assert.equal(vista.diasDeAtraso, 60);
  assert.equal(vista.plazoTexto, "60 días de atraso");
  assert.equal(vista.venceTexto, "venció el 31-12-2026");
  assert.equal(vista.tonoDePlazo, "critica");
});

test("una factura pagada no muestra atraso", () => {
  const vista = describirFactura(
    factura({ estado: "pagada", historial: [ingreso, pago] }),
    "2027-03-01",
  );

  assert.equal(vista.plazoTexto, "Pagada");
  assert.equal(vista.tonoDePlazo, "pagada");
  assert.equal(vista.vencida, false);
  assert.equal(vista.ultimoMovimiento, "Pago confirmado por Payku");
});

test("el último movimiento es el evento más nuevo, no el último del arreglo", () => {
  const desordenado = factura({ historial: [pago, ingreso] });

  assert.equal(
    describirFactura(desordenado, "2026-12-24").ultimoMovimiento,
    "Pago confirmado por Payku",
  );
});

test("sin historial la factura dice que no tiene movimientos", () => {
  assert.equal(
    describirFactura(factura(), "2026-12-24").ultimoMovimiento,
    "Sin movimientos todavía",
  );
});

test("el resumen suma lo que está en cobro y lo pagado en el mes", () => {
  const enCobro = factura({ historial: [ingreso] });
  const pagada = factura({
    id: "factura-1002",
    folio: "1002",
    monto: 90_000,
    estado: "pagada",
    historial: [pago],
  });

  const resumen = resumenDeCartera([enCobro, pagada], "2026-12-24");

  assert.equal(resumen.enCobro, 1);
  assert.equal(resumen.vencidas, 0);
  assert.equal(resumen.pagos, 1);
  assert.equal(resumen.mesTexto, "diciembre");
  assert.ok(resumen.porCobrarTexto.includes("150.000"), resumen.porCobrarTexto);
  assert.ok(resumen.recuperadoTexto.includes("90.000"), resumen.recuperadoTexto);
});

test("los mensajes de hoy se cuentan con la fecha simulada", () => {
  const conAviso = factura({
    historial: [
      ingreso,
      { fecha: "2026-12-24T12:00:00.000Z", tipo: "recordatorio", origen: "agente", hito: "D-7" },
    ],
  });

  assert.equal(resumenDeCartera([conAviso], "2026-12-24").mensajesHoy, 1);
  assert.equal(resumenDeCartera([conAviso], "2026-12-25").mensajesHoy, 0);
});

test("la distribución deja cada factura en cobro en un solo tramo", () => {
  const porVencer = factura();
  const atrasada = factura({
    id: "factura-1003",
    folio: "1003",
    monto: 40_000,
    emitidaEl: "2026-10-01",
  });

  const distribucion = distribucionPorTramo([porVencer, atrasada], "2026-12-31");

  assert.deepEqual(distribucion, [
    { tramo: "al_dia", monto: 150_000 },
    { tramo: "leve", monto: 0 },
    { tramo: "medio", monto: 0 },
    { tramo: "riesgo", monto: 40_000 },
    { tramo: "critico", monto: 0 },
  ]);
});

test("los pagos y los mensajes salen del historial, del más nuevo al más viejo", () => {
  const manual: Evento = {
    fecha: "2026-12-10T09:30:00.000Z",
    tipo: "recordatorio",
    origen: "dueño",
    mensaje: "Hola",
  };
  const conTodo = factura({ historial: [ingreso, manual, pago] });

  assert.deepEqual(
    mensajesRecientes([conTodo]).map((mensaje) => mensaje.motivo),
    ["Recordatorio manual por Telegram", "Factura enviada con el link de pago"],
  );
  assert.deepEqual(
    pagosRecibidos([conTodo]).map((recibido) => recibido.fechaTexto),
    ["20-12-2026"],
  );
  assert.deepEqual(
    historialEnVista(conTodo).map((movimiento) => movimiento.texto),
    [
      "Pago confirmado por Payku",
      "Recordatorio manual por Telegram",
      "Factura enviada con el link de pago",
    ],
  );
});

test("el evento del agente sin hito es el cliente pidiendo sus links", () => {
  const pedido: Evento = {
    fecha: "2026-12-05T10:00:00.000Z",
    tipo: "recordatorio",
    origen: "agente",
    mensaje: "Link",
  };

  assert.equal(
    historialEnVista(factura({ historial: [pedido] }))[0].texto,
    "El cliente pidió sus links de pago",
  );
});
