import { consultarCobro, crearCobro } from "@/lib/payku";

async function crear() {
  const cobro = await crearCobro({
    email: "cliente@example.com",
    orden: `demo-${Date.now()}`,
    descripcion: "Cobro de prueba CobraBot",
    monto: 1000,
  });

  console.log("Cobro creado");
  console.log(`  id:     ${cobro.id}`);
  console.log(`  estado: ${cobro.estado}`);
  console.log(`  pagar:  ${cobro.urlPago}`);

  await mostrarEstado(cobro.id);

  console.log("\nPara revisar de nuevo después de pagar:");
  console.log(`  npm run payku:demo -- estado ${cobro.id}`);
}

async function mostrarEstado(id: string) {
  const detalle = await consultarCobro(id);
  console.log("\nEstado en Payku");
  console.log(`  estado: ${detalle.estado}${detalle.pagado ? " (pagado)" : ""}`);
  console.log(`  monto:  $${detalle.monto}`);
  if (detalle.orden) console.log(`  orden:  ${detalle.orden}`);
  if (detalle.medioPago) console.log(`  medio:  ${detalle.medioPago}`);
}

const [comando, id] = process.argv.slice(2);

const tarea = comando === "estado" && id ? mostrarEstado(id) : crear();

tarea.catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
