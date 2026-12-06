import Link from "next/link";
import { Suspense } from "react";
import { Encabezado } from "@/app/_componentes/encabezado";
import { PILDORA, RUBRO, TARJETA } from "@/app/_componentes/estilos";
import { Icono } from "@/app/_componentes/iconos";
import { hoyDelDemo } from "@/app/_demo/reloj";
import { FormularioDeFactura } from "@/app/facturas/nueva/formulario";

const PASOS = [
  "Se crea el cobro en Payku con el link de pago de la factura.",
  "El cliente recibe el primer mensaje por Telegram con ese link.",
  "El agente vuelve a avisar 7 y 2 días antes del vencimiento.",
];

export default function NuevaFactura() {
  return (
    <>
      <Encabezado rubro="Cobranza" titulo="Nueva factura">
        <Link href="/facturas" className={`${PILDORA} pl-2.5`}>
          <Icono nombre="back" />
          Facturas
        </Link>
      </Encabezado>
      <div className="flex flex-wrap items-start gap-[14px]">
        <section className={`${TARJETA} flex min-w-0 flex-[3_1_460px] flex-col gap-3 p-5`}>
          <p className="m-0 text-[15px] text-tenue">
            La factura entra a cobro automático en cuanto la guardas.
          </p>
          <Suspense fallback={<p className="text-[15px] text-tenue">Cargando el formulario…</p>}>
            <Campos />
          </Suspense>
        </section>
        <aside className={`${TARJETA} flex min-w-0 flex-[2_1_300px] flex-col gap-3 p-5`}>
          <span className={RUBRO}>Qué pasa al guardar</span>
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
            {PASOS.map((paso, numero) => (
              <li key={paso} className="flex gap-2.5 text-[15px] leading-[1.45]">
                <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-menta text-[13px] font-semibold text-verde">
                  {numero + 1}
                </span>
                {paso}
              </li>
            ))}
          </ol>
          <div className="flex flex-col gap-1.5 rounded-[14px] bg-superficie-3 p-3.5">
            <span className="text-[14px] font-medium">Plazos de pago</span>
            <span className="flex justify-between text-[14px] text-tenue">
              Clientes empresa <span className="font-semibold text-tinta">30 días</span>
            </span>
            <span className="flex justify-between text-[14px] text-tenue">
              Clientes del Estado <span className="font-semibold text-tinta">60 días</span>
            </span>
          </div>
        </aside>
      </div>
    </>
  );
}

async function Campos() {
  return <FormularioDeFactura hoy={await hoyDelDemo()} />;
}
