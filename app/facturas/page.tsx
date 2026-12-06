import Link from "next/link";
import { Suspense } from "react";
import { Encabezado } from "@/app/_componentes/encabezado";
import {
  BOTON_PRIMARIO,
  CHIP,
  CHIP_POR_PLAZO,
  TARJETA,
} from "@/app/_componentes/estilos";
import { Icono } from "@/app/_componentes/iconos";
import { hoyDelDemo } from "@/app/_demo/reloj";
import { describirFactura, type FacturaEnVista } from "@/lib/cobranza/vista";
import { listarFacturas } from "@/lib/db";

const PESTANAS = [
  { clave: "todas", etiqueta: "Todas" },
  { clave: "porvencer", etiqueta: "Por vencer" },
  { clave: "vencidas", etiqueta: "Vencidas" },
  { clave: "pagadas", etiqueta: "Pagadas" },
] as const;

type Pestana = (typeof PESTANAS)[number]["clave"];

const FILTROS: Record<Pestana, (factura: FacturaEnVista) => boolean> = {
  todas: () => true,
  porvencer: (factura) => !factura.pagada && !factura.vencida,
  vencidas: (factura) => factura.vencida,
  pagadas: (factura) => factura.pagada,
};

export default function Facturas({ searchParams }: PageProps<"/facturas">) {
  return (
    <>
      <Encabezado rubro="Cobranza" titulo="Facturas">
        <Link href="/facturas/nueva" className={BOTON_PRIMARIO}>
          <Icono nombre="plus" />
          Nueva factura
        </Link>
      </Encabezado>
      <Suspense fallback={<p className="text-[15px] text-tenue">Cargando las facturas…</p>}>
        <Listado parametros={searchParams} />
      </Suspense>
    </>
  );
}

async function Listado({
  parametros,
}: {
  parametros: PageProps<"/facturas">["searchParams"];
}) {
  const { tab, q } = await parametros;
  const pestana = esPestana(tab) ? tab : "todas";
  const busqueda = typeof q === "string" ? q.trim() : "";

  const hoy = await hoyDelDemo();
  const facturas = (await listarFacturas())
    .map((factura) => describirFactura(factura, hoy))
    .sort(
      (una, otra) =>
        otra.diasDeAtraso - una.diasDeAtraso || una.folio.localeCompare(otra.folio),
    );
  const visibles = facturas.filter(
    (factura) => FILTROS[pestana](factura) && coincide(factura, busqueda),
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <div
          role="group"
          aria-label="Estado"
          className="flex gap-1 rounded-full bg-crema-2 p-[3px]"
        >
          {PESTANAS.map(({ clave, etiqueta }) => (
            <Link
              key={clave}
              href={{ pathname: "/facturas", query: { tab: clave, ...(busqueda && { q: busqueda }) } }}
              aria-current={clave === pestana ? "true" : undefined}
              className={`rounded-full px-[13px] py-1.5 text-[14px] font-medium ${
                clave === pestana
                  ? "bg-superficie text-tinta shadow-[0_1px_3px_rgba(16,24,40,.12),0_0_0_.5px_rgba(16,24,40,.08)]"
                  : "text-tenue"
              }`}
            >
              {etiqueta}{" "}
              <span className="opacity-60">{facturas.filter(FILTROS[clave]).length}</span>
            </Link>
          ))}
        </div>
        <form method="get" action="/facturas" className="ml-auto flex-[0_1_280px]">
          <input type="hidden" name="tab" value={pestana} />
          <label className="flex h-[38px] items-center gap-2 rounded-xl border border-borde bg-superficie px-3 text-tenue">
            <Icono nombre="search" tamano={15} />
            <span className="sr-only">Buscar factura</span>
            <input
              type="search"
              name="q"
              defaultValue={busqueda}
              placeholder="Cliente o N° de factura"
              className="flex-1 border-0 bg-transparent text-[15px] text-tinta outline-0"
            />
          </label>
        </form>
      </div>

      <div className={`${TARJETA} overflow-hidden`}>
        <div className="flex gap-4 border-b border-crema bg-superficie-2 px-5 py-[11px] text-[13px] font-semibold uppercase tracking-[0.04em] text-tenue">
          <span className="flex-[1_1_240px]">Cliente</span>
          <span className="w-[150px]">Monto</span>
          <span className="w-[200px]">Plazo</span>
          <span className="w-[200px]">Último movimiento</span>
          <span className="w-6" />
        </div>
        {visibles.map((factura) => (
          <Link
            key={factura.id}
            href={`/facturas/${factura.id}`}
            className={`fila flex flex-wrap items-center gap-4 border-b border-crema px-5 py-[13px] ${
              factura.pagada ? "opacity-55" : ""
            }`}
          >
            <span className="flex min-w-0 flex-[1_1_240px] flex-col gap-[3px]">
              <span className="flex items-center gap-1.5 text-[16px] font-semibold">
                {factura.cliente}
                {factura.esDelEstado && (
                  <span className="rounded-full bg-azul-suave px-[7px] py-0.5 text-[12px] font-semibold text-azul">
                    Estado · 60 días
                  </span>
                )}
              </span>
              <span className="text-[13px] text-tenue">
                N° {factura.folio} · {factura.venceTexto}
              </span>
            </span>
            <span className="w-[150px] text-[16px] font-semibold">{factura.montoTexto}</span>
            <span className="w-[200px]">
              <span className={`${CHIP} ${CHIP_POR_PLAZO[factura.tonoDePlazo]}`}>
                {factura.plazoTexto}
              </span>
            </span>
            <span className="w-[200px] text-[14px] text-tinta-2">
              {factura.ultimoMovimiento}
            </span>
            <span className="w-6 text-tenue-3">
              <Icono nombre="next" />
            </span>
          </Link>
        ))}
        {visibles.length === 0 && (
          <div className="px-8 py-8 text-center text-[15px] text-tenue">
            No hay facturas en esta vista.
          </div>
        )}
      </div>
    </div>
  );
}

function esPestana(valor: string | string[] | undefined): valor is Pestana {
  return PESTANAS.some(({ clave }) => clave === valor);
}

function coincide(factura: FacturaEnVista, busqueda: string): boolean {
  return `${factura.cliente} ${factura.folio}`
    .toLowerCase()
    .includes(busqueda.toLowerCase());
}
