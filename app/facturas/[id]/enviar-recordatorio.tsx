"use client";

import { useActionState } from "react";
import { enviarRecordatorio } from "@/app/acciones";
import { BOTON_PRIMARIO } from "@/app/_componentes/estilos";
import { Icono } from "@/app/_componentes/iconos";

export function EnviarRecordatorio({
  facturaId,
  borrador,
  montoTexto,
}: {
  facturaId: string;
  borrador: string;
  montoTexto: string;
}) {
  const [estado, accion, pendiente] = useActionState(enviarRecordatorio, null);

  return (
    <form action={accion} className="flex flex-col gap-3">
      <input type="hidden" name="facturaId" value={facturaId} />
      <div className="flex flex-col gap-2.5 rounded-[14px] bg-lienzo p-3.5">
        <span className="text-[13px] text-tenue">Vista previa · Telegram al cliente</span>
        <div className="flex max-w-[540px] flex-col gap-2.5 self-start rounded-[4px_16px_16px_16px] bg-superficie px-3.5 py-3 shadow-[0_0_0_1px_var(--color-borde)]">
          <label className="sr-only" htmlFor="cuerpo">
            Mensaje del recordatorio
          </label>
          <textarea
            // El borrador lo calcula el servidor con la fecha del demo: la key lo
            // remonta cuando cambia, porque defaultValue no reemplaza el texto del DOM.
            key={borrador}
            id="cuerpo"
            name="cuerpo"
            rows={3}
            defaultValue={borrador}
            className="resize-y border-0 bg-transparent text-[15px] leading-[1.55] text-tinta outline-0"
          />
          <div className="flex items-center gap-3 rounded-xl bg-menta p-2.5">
            <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-superficie text-verde shadow-[0_0_0_1px_var(--color-menta-borde)]">
              <Icono nombre="link" tamano={17} />
            </span>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold">Pagar {montoTexto}</span>
              <span className="text-[13px] text-tenue">
                El link de Payku se agrega al final del mensaje
              </span>
            </span>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="submit" disabled={pendiente} className={`${BOTON_PRIMARIO} disabled:opacity-60`}>
          <Icono nombre="send" tamano={15} />
          {pendiente ? "Enviando…" : "Enviar recordatorio ahora"}
        </button>
        {estado?.enviado && (
          <span className="flex items-center gap-1.5 text-[14px] font-medium text-verde">
            <Icono nombre="check" tamano={15} />
            Enviado por Telegram.
          </span>
        )}
        {estado?.error && (
          <span role="alert" className="text-[14px] font-medium text-ambar">
            {estado.error}
          </span>
        )}
        {!estado && (
          <span className="text-[13px] text-tenue">
            Opcional: el agente lo enviará solo de todas formas.
          </span>
        )}
      </div>
    </form>
  );
}
