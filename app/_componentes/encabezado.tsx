import type { ReactNode } from "react";

export function Encabezado({
  rubro,
  titulo,
  children,
}: {
  rubro: string;
  titulo: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex min-h-11 flex-wrap items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[13px] text-tenue">{rubro}</span>
        <h1 className="m-0 text-[26px] font-semibold tracking-[-0.02em]">{titulo}</h1>
      </div>
      {children}
    </header>
  );
}
