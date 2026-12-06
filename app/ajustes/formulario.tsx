"use client";

import { useActionState } from "react";
import { guardarConfiguracion } from "@/app/acciones";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA_CAMPO } from "@/app/_componentes/estilos";
import { Icono } from "@/app/_componentes/iconos";
import type { Ajustes } from "@/lib/ajustes";

const CAMPOS: {
  nombre: keyof Ajustes;
  etiqueta: string;
  ayuda: string;
  ejemplo: string;
  opcional?: boolean;
}[] = [
  {
    nombre: "duenoNombre",
    etiqueta: "Nombre de tu empresa",
    ayuda: "Con este nombre te identifican tus clientes ante el bot.",
    ejemplo: "Ferretería Sur",
  },
  {
    nombre: "duenoTelegramChatId",
    etiqueta: "Tu chat id de Telegram",
    ayuda: "Te autentica como dueño en el bot. Pídeselo a @userinfobot. En blanco, el bot solo atiende clientes.",
    ejemplo: "7407962983",
    opcional: true,
  },
  {
    nombre: "clienteTelegramChatId",
    etiqueta: "Chat id del cliente",
    ayuda: "Destino de los recordatorios del demo.",
    ejemplo: "7407962983",
  },
  {
    nombre: "clienteEmail",
    etiqueta: "Correo del cliente",
    ayuda: "Va en el cobro de Payku.",
    ejemplo: "contacto@ferreteriasur.com",
  },
  {
    nombre: "clienteTelefono",
    etiqueta: "Teléfono del cliente",
    ayuda: "Formato E.164, para cuando el canal sea WhatsApp.",
    ejemplo: "+56912341234",
  },
  {
    nombre: "clienteRut",
    etiqueta: "RUT del cliente",
    ayuda: "Solo sirve para traer facturas desde OpenFactura. Déjalo en blanco si las ingresas a mano.",
    ejemplo: "76430498-5",
    opcional: true,
  },
];

export function FormularioDeAjustes({ ajustes }: { ajustes: Partial<Ajustes> }) {
  const [estado, accion, pendiente] = useActionState(guardarConfiguracion, null);

  return (
    <form action={accion} className="flex flex-col gap-3">
      <div className="grid gap-x-4 gap-y-3 @[34rem]:grid-cols-2">
        {CAMPOS.map(({ nombre, etiqueta, ayuda, ejemplo, opcional }) => (
          <label key={nombre} className={ETIQUETA_CAMPO}>
            <span className="flex items-baseline gap-1.5">
              {etiqueta}
              {opcional && <span className="text-[13px] text-tenue-2">opcional</span>}
            </span>
            <input
              name={nombre}
              defaultValue={ajustes[nombre] ?? ""}
              placeholder={ejemplo}
              className={CAMPO}
            />
            <span className="text-[13px] text-tenue">{ayuda}</span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="submit" disabled={pendiente} className={`${BOTON_PRIMARIO} disabled:opacity-60`}>
          {pendiente ? "Guardando…" : "Guardar ajustes"}
        </button>
        {estado?.guardado && (
          <span className="flex items-center gap-1.5 text-[14px] font-medium text-verde">
            <Icono nombre="check" tamano={15} />
            Guardado.
          </span>
        )}
        {estado?.error && (
          <span role="alert" className="whitespace-pre-line text-[14px] font-medium text-ambar">
            {estado.error}
          </span>
        )}
      </div>
    </form>
  );
}
