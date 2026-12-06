import Link from "next/link";
import { Suspense } from "react";
import { Encabezado } from "@/app/_componentes/encabezado";
import {
  BOTON_PRIMARIO,
  COLOR_POR_TRAMO,
  TARJETA,
} from "@/app/_componentes/estilos";
import { Icono } from "@/app/_componentes/iconos";
import { hoyDelDemo } from "@/app/_demo/reloj";
import { formatearMonto } from "@/lib/cobranza/formato";
import {
  TRAMOS,
  distribucionPorTramo,
  mensajesRecientes,
  pagosRecibidos,
  resumenDeCartera,
} from "@/lib/cobranza/vista";
import { listarFacturas } from "@/lib/db";

const MENSAJES_VISIBLES = 5;
const PAGOS_VISIBLES = 4;

export default function Inicio() {
  return (
    <>
      <Encabezado rubro="Cobranza automática" titulo="Inicio">
        <Link href="/facturas/nueva" className={BOTON_PRIMARIO}>
          <Icono nombre="plus" />
          Nueva factura
        </Link>
      </Encabezado>
      <Suspense fallback={<p className="text-[15px] text-tenue">Cargando la cartera…</p>}>
        <Cartera />
      </Suspense>
    </>
  );
}

async function Cartera() {
  const hoy = await hoyDelDemo();
  const facturas = await listarFacturas();
  const resumen = resumenDeCartera(facturas, hoy);
  const distribucion = distribucionPorTramo(facturas, hoy);
  const mensajes = mensajesRecientes(facturas).slice(0, MENSAJES_VISIBLES);
  const pagos = pagosRecibidos(facturas).slice(0, PAGOS_VISIBLES);
  const porCobrar = distribucion.reduce((total, tramo) => total + tramo.monto, 0);
  const montoPorTramo = new Map(distribucion.map(({ tramo, monto }) => [tramo, monto]));

  return (
    <div className="flex flex-col gap-[14px]">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-2xl bg-bosque px-5 py-[18px] text-white">
          <span className="text-[14px] text-plata">Por cobrar</span>
          <span className="text-[30px] font-semibold tracking-[-0.02em]">
            {resumen.porCobrarTexto}
          </span>
          <span className="text-[13px] text-plata">
            {resumen.enCobro} en cobro · {resumen.vencidas} vencidas
          </span>
        </div>
        <div className={`${TARJETA} flex flex-col gap-1 px-5 py-[18px]`}>
          <span className="flex items-center gap-1.5 text-[14px] text-tenue">
            <Icono nombre="chat" tamano={15} />
            Mensajes enviados hoy
          </span>
          <span className="text-[30px] font-semibold tracking-[-0.02em]">
            {resumen.mensajesHoy}
          </span>
          <span className="text-[13px] text-tenue">El agente los envió solo</span>
        </div>
        <div className={`${TARJETA} flex flex-col gap-1 px-5 py-[18px]`}>
          <span className="flex items-center gap-1.5 text-[14px] text-verde">
            <Icono nombre="check" tamano={15} />
            Recuperado en {resumen.mesTexto}
          </span>
          <span className="text-[30px] font-semibold tracking-[-0.02em]">
            {resumen.recuperadoTexto}
          </span>
          <span className="text-[13px] text-tenue">{resumen.pagos} pagos vía Payku</span>
        </div>
      </div>

      <section className={`${TARJETA} flex flex-col gap-3 px-5 py-4`}>
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="m-0 flex-1 text-[16px] font-semibold">Cómo están tus facturas</h2>
          <span className="text-[13px] text-tenue">
            Cada color agrupa las facturas en cobro según cuánto se han atrasado
          </span>
        </div>
        <div className="flex h-3 gap-[3px] overflow-hidden rounded-xl bg-crema">
          {distribucion
            .filter((tramo) => tramo.monto > 0)
            .map((tramo) => (
              <span
                key={tramo.tramo}
                className="block h-full"
                style={{
                  background: COLOR_POR_TRAMO[tramo.tramo],
                  flex: `${tramo.monto} 1 0`,
                }}
              />
            ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          {TRAMOS.map(({ tramo, etiqueta, descripcion }) => {
            const monto = montoPorTramo.get(tramo) ?? 0;
            return (
              <div
                key={tramo}
                className={`flex items-start gap-2 ${monto === 0 ? "opacity-45" : ""}`}
              >
                <span
                  className="mt-1 h-2.5 w-2.5 flex-none rounded-full"
                  style={{ background: COLOR_POR_TRAMO[tramo] }}
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[14px] font-semibold">{etiqueta}</span>
                  <span className="text-[15px] font-semibold tracking-[-0.01em]">
                    {formatearMonto(monto)}
                  </span>
                  <span className="text-[13px] leading-[1.4] text-tenue">{descripcion}</span>
                </span>
              </div>
            );
          })}
        </div>
        {porCobrar === 0 && (
          <p className="m-0 text-[14px] text-tenue">
            No hay facturas en cobro. Ingresa una para que el agente empiece a trabajar.
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-stretch gap-[14px]">
        <section className={`${TARJETA} flex min-w-0 flex-[3_1_480px] flex-col gap-1 px-5 py-4`}>
          <div className="mb-1.5 flex flex-col gap-0.5">
            <h2 className="m-0 text-[16px] font-semibold">Mensajes enviados por el agente</h2>
            <span className="text-[13px] text-tenue">
              Al ingresar la factura, 7 días antes del vencimiento y 2 días antes
            </span>
          </div>
          {mensajes.length === 0 && (
            <p className="m-0 py-2 text-[14px] text-tenue">Todavía no hay mensajes.</p>
          )}
          {mensajes.map((mensaje) => (
            <Link
              key={`${mensaje.facturaId}-${mensaje.horaTexto}-${mensaje.motivo}`}
              href={`/facturas/${mensaje.facturaId}`}
              className="fila flex items-center gap-3 border-t border-crema px-1 py-2.5"
            >
              <span className="flex h-8 w-8 flex-none items-center justify-center rounded-[10px] bg-hielo text-bosque">
                <Icono nombre="chat" tamano={15} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-medium">{mensaje.cliente}</span>
                <span className="text-[13px] text-tenue">Telegram · {mensaje.motivo}</span>
              </span>
              <span className="text-right text-[13px] text-tenue-2">
                {mensaje.fechaTexto} {mensaje.horaTexto}
              </span>
            </Link>
          ))}
        </section>

        <section className={`${TARJETA} flex min-w-0 flex-[2_1_300px] flex-col gap-0.5 px-5 py-4`}>
          <div className="mb-1.5 flex items-center">
            <h2 className="m-0 flex-1 text-[16px] font-semibold">Pagos recientes</h2>
            <Link href="/pagos" className="vidrio rounded-full px-[11px] py-[5px] text-[13px] font-medium">
              Ver todos
            </Link>
          </div>
          {pagos.length === 0 && (
            <p className="m-0 py-2 text-[14px] text-tenue">Todavía no hay pagos.</p>
          )}
          {pagos.map((pago) => (
            <div
              key={`${pago.facturaId}-${pago.fechaTexto}`}
              className="flex items-center gap-3 border-t border-crema py-2"
            >
              <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-verde-suave text-verde">
                <Icono nombre="check" tamano={14} />
              </span>
              <span className="flex flex-1 flex-col gap-px">
                <span className="text-[15px] font-medium">{pago.cliente}</span>
                <span className="text-[13px] text-tenue">
                  {pago.fechaTexto} · Factura N° {pago.folio}
                </span>
              </span>
              <span className="text-[15px] font-semibold text-verde">+{pago.montoTexto}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
