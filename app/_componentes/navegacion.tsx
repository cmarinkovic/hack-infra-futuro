"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icono, type NombreDeIcono } from "@/app/_componentes/iconos";

const DESTINOS: { href: string; etiqueta: string; icono: NombreDeIcono }[] = [
  { href: "/", etiqueta: "Inicio", icono: "home" },
  { href: "/facturas", etiqueta: "Facturas", icono: "receipt" },
  { href: "/pagos", etiqueta: "Pagos recibidos", icono: "card" },
  { href: "/ajustes", etiqueta: "Ajustes", icono: "sliders" },
];

export function Navegacion() {
  return <Menu ruta={usePathname()} />;
}

export function Menu({ ruta }: { ruta: string | null }) {
  return (
    <div className="flex flex-col gap-[3px]">
      <span className="px-3 pb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-salvia-2">
        Menú
      </span>
      {DESTINOS.map(({ href, etiqueta, icono }) => (
        <Link
          key={href}
          href={href}
          aria-current={esActivo(ruta, href) ? "page" : undefined}
          className={`enlace-nav flex w-full items-center gap-3 rounded-xl px-3 py-[11px] text-[17px] font-medium ${
            esActivo(ruta, href)
              ? "bg-white/[.14] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)]"
              : "text-nieve-2"
          }`}
        >
          <Icono nombre={icono} tamano={20} />
          <span className="flex-1 text-left">{etiqueta}</span>
        </Link>
      ))}
    </div>
  );
}

function esActivo(ruta: string | null, href: string): boolean {
  if (!ruta) return false;
  return href === "/" ? ruta === "/" : ruta.startsWith(href);
}
