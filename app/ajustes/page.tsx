import { Suspense } from "react";
import { Encabezado } from "@/app/_componentes/encabezado";
import { RUBRO, TARJETA } from "@/app/_componentes/estilos";
import { FormularioDeAjustes } from "@/app/ajustes/formulario";
import { ImportarDeOpenFactura } from "@/app/ajustes/importar";
import { leerAjustesParciales } from "@/lib/ajustes";

export default function Ajustes() {
  return (
    <>
      <Encabezado rubro="Configuración" titulo="Ajustes" />
      <Suspense fallback={<p className="text-[15px] text-tenue">Cargando los ajustes…</p>}>
        <Paneles />
      </Suspense>
    </>
  );
}

async function Paneles() {
  const ajustes = await leerAjustesParciales();

  return (
    <div className="flex flex-wrap items-start gap-[14px]">
      <section className={`${TARJETA} @container flex min-w-0 flex-[3_1_560px] flex-col gap-3 p-5`}>
        <span className={RUBRO}>Datos del demo</span>
        <p className="m-0 text-[15px] text-tenue">
          Estos datos viven solo acá: la app y el bot los usan desde el próximo mensaje.
        </p>
        <FormularioDeAjustes ajustes={ajustes} />
      </section>

      <aside className={`${TARJETA} flex min-w-0 flex-[2_1_300px] flex-col gap-3 p-5`}>
        <span className={RUBRO}>Importar desde OpenFactura</span>
        <ImportarDeOpenFactura rutCliente={ajustes.clienteRut} />
        <p className="m-0 border-t border-crema pt-3 text-[13px] leading-[1.5] text-tenue">
          El ambiente de pruebas de OpenFactura no trae el contacto del cliente ni la fecha de
          vencimiento: el correo y el Telegram salen de esta misma pantalla, y el vencimiento de
          los plazos de 30 y 60 días.
        </p>
      </aside>
    </div>
  );
}
