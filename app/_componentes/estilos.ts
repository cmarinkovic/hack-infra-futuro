import type { TonoDePlazo, Tramo } from "@/lib/cobranza/vista";

export const TARJETA = "rounded-2xl border border-borde bg-superficie";

export const CHIP =
  "inline-flex items-center gap-[5px] self-start whitespace-nowrap rounded-full px-[9px] py-1 text-[13px] font-semibold";

export const CHIP_POR_PLAZO: Record<TonoDePlazo, string> = {
  pagada: "bg-verde-suave text-verde",
  por_vencer: "bg-menta text-verde",
  atrasada: "bg-crema text-tinta-2",
  critica: "bg-ambar-suave text-ambar",
};

export const COLOR_POR_TRAMO: Record<Tramo, string> = {
  al_dia: "#bfd9cf",
  leve: "#8fc2b0",
  medio: "#a9b4c8",
  riesgo: "#d9ae6e",
  critico: "#c98a84",
};

export const BOTON_PRIMARIO =
  "flex h-10 items-center gap-1.5 rounded-xl bg-bosque px-4 text-[15px] font-semibold text-white";

export const PILDORA =
  "vidrio flex items-center gap-1 rounded-full px-3.5 py-[7px] text-[14px] font-medium";

export const CAMPO =
  "h-10 rounded-[10px] border border-borde bg-superficie-2 px-3 text-[15px] text-tinta outline-0";

export const ETIQUETA_CAMPO = "flex flex-col gap-1.5 text-[14px] text-tenue";

export const RUBRO =
  "m-0 text-[13px] font-semibold uppercase tracking-[0.05em] text-tenue";
