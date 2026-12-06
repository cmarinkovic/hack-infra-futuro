"use client";

import { useActionState } from "react";
import { crearFactura } from "@/app/acciones";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA_CAMPO } from "@/app/_componentes/estilos";

export function FormularioDeFactura({ hoy }: { hoy: string }) {
  const [error, accion, pendiente] = useActionState<string | null, FormData>(
    crearFactura,
    null,
  );

  return (
    <form key={hoy} action={accion} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={ETIQUETA_CAMPO}>
          Cliente
          <input name="nombre" required placeholder="Ferretería El Roble" className={CAMPO} />
        </label>
        <label className={ETIQUETA_CAMPO}>
          Tipo de cliente
          <select name="tipo" defaultValue="privado" className={CAMPO}>
            <option value="privado">Empresa · paga en 30 días</option>
            <option value="estado">Estado · paga en 60 días</option>
          </select>
        </label>
        <label className={ETIQUETA_CAMPO}>
          N° de factura
          <input name="folio" required placeholder="1042" className={CAMPO} />
        </label>
        <label className={ETIQUETA_CAMPO}>
          Monto
          <span className={`${CAMPO} flex items-center gap-1`}>
            <span className="text-tenue">$</span>
            <input
              name="monto"
              inputMode="numeric"
              required
              placeholder="640000"
              className="flex-1 border-0 bg-transparent text-[15px] text-tinta outline-0"
            />
          </span>
        </label>
        <label className={ETIQUETA_CAMPO}>
          Fecha de emisión
          <input type="date" name="emitidaEl" defaultValue={hoy} required className={CAMPO} />
        </label>
      </div>
      {error && (
        <p role="alert" className="m-0 whitespace-pre-line text-[14px] font-medium text-ambar">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pendiente}
        className={`${BOTON_PRIMARIO} mt-1 h-11 self-start px-5 text-[16px] disabled:opacity-60`}
      >
        {pendiente ? "Creando el cobro…" : "Crear factura y avisar al cliente"}
      </button>
    </form>
  );
}
