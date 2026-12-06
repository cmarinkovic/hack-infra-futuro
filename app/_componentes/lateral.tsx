import { Suspense } from "react";
import { ControlDeFecha } from "@/app/_componentes/control-de-fecha";
import { Menu, Navegacion } from "@/app/_componentes/navegacion";
import { leerAjustesParciales } from "@/lib/ajustes";

export function Lateral() {
  return (
    <nav
      aria-label="Principal"
      className="lateral box-border flex max-w-[252px] flex-[1_1_232px] flex-col gap-[18px] bg-bosque px-3 pt-5 pb-4 text-nieve"
    >
      <div className="flex items-center gap-3 px-2 py-0.5">
        <div className="flex h-[46px] w-[46px] items-center justify-center rounded-[13px] bg-lienzo">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            role="img"
            aria-label="Logo de PinPay"
            className="fill-none stroke-bosque stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
          >
            <path d="M12 21.5s-6.5-5.7-6.5-11.2a6.5 6.5 0 0 1 13 0c0 5.5-6.5 11.2-6.5 11.2z" />
            <path d="M9.3 10.3l1.9 1.9 3.6-3.7" />
          </svg>
        </div>
        <span className="text-[26px] font-bold tracking-[-0.03em] text-white">PinPay</span>
      </div>

      <Suspense fallback={<div className="h-[62px] rounded-xl bg-white/[.08]" />}>
        <Identidad />
      </Suspense>

      <Suspense fallback={<Menu ruta={null} />}>
        <Navegacion />
      </Suspense>

      <div className="flex flex-col gap-2">
        <span className="px-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-salvia-2">
          Agente
        </span>
        <Suspense
          fallback={<div className="h-[118px] rounded-[14px] bg-white/[.08]" />}
        >
          <ControlDeFecha />
        </Suspense>
        <span className="px-3 text-[13px] leading-[1.4] text-salvia">
          Revisa los pagos en Payku y envía los recordatorios que correspondan a esa fecha.
        </span>
      </div>
    </nav>
  );
}

async function Identidad() {
  const { duenoNombre = "Tu empresa" } = await leerAjustesParciales();

  return (
    <div className="flex items-center gap-3 rounded-xl bg-white/[.08] p-3">
      <span className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-full bg-lienzo text-[13px] font-bold text-bosque">
        {iniciales(duenoNombre)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-[1.3]">
        <span className="text-[15px] font-semibold text-white">{duenoNombre}</span>
        <span className="text-[13px] text-salvia">Cobranza automática</span>
      </span>
    </div>
  );
}

function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .map((palabra) => palabra[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
