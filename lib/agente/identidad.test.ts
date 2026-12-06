import assert from "node:assert/strict";
import { test } from "node:test";
import { rolDeConversacion } from "@/lib/agente/identidad";

test("el chat id configurado del dueño es el único que manda como dueño", () => {
  assert.equal(rolDeConversacion("8123456", "8123456"), "dueño");
});

test("cualquier otro chat id es un cliente", () => {
  assert.equal(rolDeConversacion("9999999", "8123456"), "cliente");
  assert.equal(rolDeConversacion("81234567", "8123456"), "cliente");
  assert.equal(rolDeConversacion("-8123456", "8123456"), "cliente");
});

test("una conversación sin id no pasa como dueño aunque el id configurado esté vacío", () => {
  assert.equal(rolDeConversacion("", ""), "cliente");
});

test("sin chat id de dueño configurado, nadie es dueño", () => {
  assert.equal(rolDeConversacion("8123456", undefined), "cliente");
  assert.equal(rolDeConversacion("", undefined), "cliente");
});
