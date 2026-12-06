import { esOrganismoPublico, listarFacturasEmitidas } from "@/lib/openfactura";

// Sonda del ambiente de pruebas: confirma el filtro por RUT receptor y el código
// de actividad con que se marca a un cliente del Estado.
const [rut = "", folio] = process.argv.slice(2);

async function main() {
  if (!rut) {
    console.error("Uso: npm run openfactura:demo -- <rut-con-dv> [folio]");
    process.exitCode = 1;
    return;
  }

  const documentos = await listarFacturasEmitidas({ rutReceptor: rut, folio });
  console.log(`Facturas emitidas al ${rut}: ${documentos.length}`);
  for (const documento of documentos) {
    console.log(
      `  N° ${documento.folio} · ${documento.nombreReceptor} · ${documento.emitidaEl} · $${documento.monto}`,
    );
  }

  console.log(`¿Organismo público? ${await esOrganismoPublico(rut) ? "sí" : "no"}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
