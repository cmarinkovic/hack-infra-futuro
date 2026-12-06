"use client";

import { useActionState } from "react";
import { importarFacturas } from "@/app/acciones";
import { CAMPO, ETIQUETA_CAMPO, PILDORA } from "@/app/_componentes/estilos";
import { Icono } from "@/app/_componentes/iconos";

export function ImportarDeOpenFactura({ rutCliente }: { rutCliente?: string }) {
  const [estado, accion, pendiente] = useActionState(importarFacturas, null);

  return (
    <form action={accion} className="flex flex-col gap-3">
      <p className="m-0 text-[15px] text-tenue">
        {rutCliente
          ? `Trae las facturas electrónicas emitidas al RUT ${rutCliente} y las pone en cobro: crea el link de Payku y avisa al cliente.`
          : "Opcional: guarda el RUT del cliente para traer sus facturas desde acá. Sin eso, las facturas entran por “Nueva factura” o por el bot."}
      </p>
      <label className={ETIQUETA_CAMPO}>
        Folio puntual (opcional)
        <input name="folio" placeholder="1042" className={CAMPO} />
        <span className="text-[13px] text-tenue">
          En blanco trae todas las de ese cliente, hasta 5 por vez.
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="submit" disabled={pendiente || !rutCliente} className={`${PILDORA} disabled:opacity-50`}>
          <Icono nombre="receipt" tamano={15} />
          {pendiente ? "Buscando…" : "Traer facturas"}
        </button>
      </div>
      {estado?.error && (
        <p role="alert" className="m-0 whitespace-pre-line text-[14px] font-medium text-ambar">
          {estado.error}
        </p>
      )}
      {estado?.resumen && (
        <div className="flex flex-col gap-1.5 rounded-[14px] bg-superficie-3 p-3.5 text-[14px]">
          <span className="font-medium">
            {estado.resumen.disponibles} facturas encontradas en OpenFactura
          </span>
          {estado.resumen.importadas.map(({ folio, cliente }) => (
            <span key={folio} className="flex items-center gap-1.5 text-verde">
              <Icono nombre="check" tamano={14} />N° {folio} · {cliente}
            </span>
          ))}
          {estado.resumen.omitidas.map(({ folio, motivo }) => (
            <span key={folio} className="text-tenue">
              N° {folio}: {motivo}
            </span>
          ))}
        </div>
      )}
    </form>
  );
}
