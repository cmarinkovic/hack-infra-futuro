import Link from "next/link";
import { Suspense } from "react";
import { Encabezado } from "@/app/_componentes/encabezado";
import { TARJETA } from "@/app/_componentes/estilos";
import { Icono } from "@/app/_componentes/iconos";
import { hoyDelDemo } from "@/app/_demo/reloj";
import { pagosRecibidos, resumenDeCartera } from "@/lib/cobranza/vista";
import { listarFacturas } from "@/lib/db";

export default function Pagos() {
  return (
    <>
      <Encabezado rubro="Payku" titulo="Pagos recibidos" />
      <Suspense fallback={<p className="text-[15px] text-tenue">Cargando los pagos…</p>}>
        <Recibidos />
      </Suspense>
    </>
  );
}

async function Recibidos() {
  const hoy = await hoyDelDemo();
  const facturas = await listarFacturas();
  const resumen = resumenDeCartera(facturas, hoy);
  const pagos = pagosRecibidos(facturas);

  return (
    <div className="flex max-w-[900px] flex-col gap-3">
      <div className={`${TARJETA} flex flex-wrap gap-8 px-5 py-4`}>
        <span className="flex flex-col gap-0.5">
          <span className="text-[13px] text-tenue">Recibido en {resumen.mesTexto}</span>
          <span className="text-[26px] font-semibold tracking-[-0.02em] text-verde">
            {resumen.recuperadoTexto}
          </span>
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-[13px] text-tenue">Pagos del mes</span>
          <span className="text-[26px] font-semibold tracking-[-0.02em]">{resumen.pagos}</span>
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-[13px] text-tenue">Pagos en total</span>
          <span className="text-[26px] font-semibold tracking-[-0.02em]">{pagos.length}</span>
        </span>
      </div>

      <div className={`${TARJETA} overflow-hidden`}>
        {pagos.map((pago) => (
          <Link
            key={`${pago.facturaId}-${pago.fechaTexto}`}
            href={`/facturas/${pago.facturaId}`}
            className="fila flex items-center gap-3.5 border-b border-crema px-5 py-[13px]"
          >
            <span className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-full bg-verde-suave text-verde">
              <Icono nombre="check" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{pago.cliente}</span>
              <span className="text-[13px] text-tenue">
                Factura N° {pago.folio} · pagada con el link de Payku
              </span>
            </span>
            <span className="w-[90px] text-[14px] text-tenue">{pago.fechaTexto}</span>
            <span className="w-[110px] text-right text-[16px] font-semibold text-verde">
              +{pago.montoTexto}
            </span>
          </Link>
        ))}
        {pagos.length === 0 && (
          <div className="px-8 py-8 text-center text-[15px] text-tenue">
            Todavía no hay pagos confirmados por Payku.
          </div>
        )}
      </div>
    </div>
  );
}
