import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Encabezado } from "@/app/_componentes/encabezado";
import { CHIP, CHIP_POR_PLAZO, PILDORA, RUBRO, TARJETA } from "@/app/_componentes/estilos";
import { Icono } from "@/app/_componentes/iconos";
import { hoyDelDemo } from "@/app/_demo/reloj";
import { EnviarRecordatorio } from "@/app/facturas/[id]/enviar-recordatorio";
import { formatearFecha } from "@/lib/cobranza/formato";
import type { Hito } from "@/lib/cobranza/modelo";
import {
  type EstadoDePaso,
  secuenciaDeCobro,
  vencimiento,
} from "@/lib/cobranza/reglas";
import { describirFactura, historialEnVista } from "@/lib/cobranza/vista";
import { obtenerFactura } from "@/lib/db";
import { plantillaDeRecordatorio } from "@/lib/redactor";

const PASO_POR_HITO: Record<Hito, string> = {
  ingreso: "Aviso al ingresar la factura",
  "D-7": "Recordatorio 7 días antes",
  "D-2": "Recordatorio 2 días antes",
};

const ESTADO_DEL_PASO: Record<EstadoDePaso, string> = {
  enviado: "Enviado",
  en_curso: "Próximo envío automático",
  programado: "Programado",
  omitido: "No se envió",
};

const COLOR_DEL_PASO: Record<EstadoDePaso, string> = {
  enviado: "text-verde",
  en_curso: "text-bosque",
  programado: "text-tenue",
  omitido: "text-tenue",
};

export default function DetalleDeFactura({ params }: PageProps<"/facturas/[id]">) {
  return (
    <>
      <Encabezado rubro="Facturas" titulo="Detalle de la factura" />
      <Suspense fallback={<p className="text-[15px] text-tenue">Cargando la factura…</p>}>
        <Detalle parametros={params} />
      </Suspense>
    </>
  );
}

async function Detalle({
  parametros,
}: {
  parametros: PageProps<"/facturas/[id]">["params"];
}) {
  const { id } = await parametros;
  const factura = await obtenerFactura(id);
  if (!factura) notFound();

  const hoy = await hoyDelDemo();
  const vista = describirFactura(factura, hoy);
  const secuencia = secuenciaDeCobro(factura, hoy);
  const historial = historialEnVista(factura);
  const pendiente =
    secuencia.find((paso) => paso.estado === "en_curso") ??
    secuencia.find((paso) => paso.estado === "programado");

  return (
    <div className="flex flex-col gap-[14px]">
      <Link href="/facturas" className={`${PILDORA} self-start pl-2.5`}>
        <Icono nombre="back" />
        Facturas
      </Link>

      {vista.pagada && (
        <div className="flex items-center gap-2.5 rounded-[14px] bg-verde-suave px-4 py-3 text-[15px] text-verde">
          <Icono nombre="check" tamano={18} />
          <span>
            <strong className="font-semibold">Pago confirmado por Payku.</strong>{" "}
            {vista.cliente} pagó {vista.montoTexto} y el caso quedó cerrado.
          </span>
        </div>
      )}

      <div className={`${TARJETA} flex flex-wrap items-center gap-5 px-[22px] py-[18px]`}>
        <div className="flex flex-[1_1_320px] flex-col gap-1.5">
          <span className={`${CHIP} ${CHIP_POR_PLAZO[vista.tonoDePlazo]}`}>
            {vista.plazoTexto}
          </span>
          <h2 className="m-0 text-[26px] font-semibold tracking-[-0.02em]">{vista.cliente}</h2>
          <span className="text-[14px] text-tenue">
            Factura N° {vista.folio} · emitida el {vista.emitidaTexto} · {vista.venceTexto}
            {vista.esDelEstado ? " · cliente del Estado, 60 días" : " · cliente privado, 30 días"}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] text-tenue">Monto</span>
          <span className="text-[26px] font-semibold tracking-[-0.02em]">
            {vista.montoTexto}
          </span>
          <a
            href={vista.urlPago}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-[13px] font-medium text-verde"
          >
            <Icono nombre="link" tamano={14} />
            Abrir el link de pago
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-[14px]">
        <div className="flex min-w-0 flex-[2_1_480px] flex-col gap-[14px]">
          <section className={`${TARJETA} flex flex-col gap-3 px-[22px] py-[18px]`}>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex flex-1 flex-col gap-0.5">
                <h3 className="m-0 text-[16px] font-semibold">Próximo mensaje automático</h3>
                <span className="text-[13px] text-tenue">
                  {vista.pagada
                    ? "Caso cerrado: no hay más envíos."
                    : pendiente?.estado === "en_curso"
                      ? "Sale al correr el agente con esta fecha."
                      : pendiente
                        ? `Sale solo el ${formatearFecha(pendiente.fecha)}.`
                        : "Ya no quedan avisos antes del vencimiento."}
                </span>
              </div>
              <span className={`${CHIP} bg-hielo text-bosque`}>
                <Icono nombre="chat" tamano={14} />
                Telegram
              </span>
            </div>
            {vista.pagada ? (
              <p className="m-0 text-[14px] text-tenue">
                La factura está pagada: el agente ya no envía recordatorios.
              </p>
            ) : (
              <EnviarRecordatorio
                facturaId={factura.id}
                montoTexto={vista.montoTexto}
                borrador={plantillaDeRecordatorio(factura, pendiente?.hito ?? "D-2")}
              />
            )}
          </section>

          <section className={`${TARJETA} flex flex-col gap-1 px-[22px] py-4`}>
            <h3 className="m-0 mb-1.5 text-[16px] font-semibold">
              Historial de pagos y mensajes
            </h3>
            {historial.length === 0 && (
              <p className="m-0 py-2 text-[14px] text-tenue">Sin movimientos todavía.</p>
            )}
            {historial.map((movimiento) => (
              <div
                key={`${movimiento.fechaTexto}-${movimiento.horaTexto}-${movimiento.texto}`}
                className="flex items-center gap-3 border-t border-crema py-2 text-[14px]"
              >
                <span className="w-[86px] text-tenue">{movimiento.fechaTexto}</span>
                <span className="w-[46px] text-tenue-2">{movimiento.horaTexto}</span>
                <span
                  className={`h-2 w-2 flex-none rounded-full ${
                    movimiento.tipo === "pago" ? "bg-verde" : "bg-bosque"
                  }`}
                />
                <span className="flex-1">{movimiento.texto}</span>
                {movimiento.montoTexto && (
                  <span className="font-semibold text-verde">{movimiento.montoTexto}</span>
                )}
              </div>
            ))}
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_290px] flex-col gap-[14px]">
          <section className={`${TARJETA} flex flex-col gap-2.5 px-5 py-4`}>
            <h3 className={RUBRO}>Secuencia de cobro</h3>
            {secuencia.map((paso) => (
              <div key={paso.hito} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-6 w-6 flex-none items-center justify-center rounded-full ${
                      paso.estado === "en_curso"
                        ? "bg-bosque text-white"
                        : paso.estado === "enviado"
                          ? "bg-verde-suave text-verde"
                          : "bg-crema text-tenue"
                    }`}
                  >
                    <Icono nombre={paso.estado === "enviado" ? "check" : "chat"} tamano={12} />
                  </span>
                  <span className="min-h-2.5 w-[1.5px] flex-1 bg-borde" />
                </div>
                <div className="flex flex-1 flex-col gap-px pb-3">
                  <span className="text-[13px] text-tenue">{formatearFecha(paso.fecha)}</span>
                  <span className="text-[15px] font-medium">{PASO_POR_HITO[paso.hito]}</span>
                  <span className={`text-[13px] font-medium ${COLOR_DEL_PASO[paso.estado]}`}>
                    {ESTADO_DEL_PASO[paso.estado]}
                  </span>
                </div>
              </div>
            ))}
            <div className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-crema text-tenue">
                  <Icono nombre="receipt" tamano={12} />
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-px">
                <span className="text-[13px] text-tenue">
                  {formatearFecha(vencimiento(factura))}
                </span>
                <span className="text-[15px] font-medium">Vencimiento</span>
                <span className="text-[13px] text-tenue">
                  Después de esta fecha el demo no envía más avisos
                </span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
