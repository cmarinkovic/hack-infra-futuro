import { Suspense } from "react";
import { Encabezado } from "@/app/_componentes/encabezado";
import { RUBRO, TARJETA } from "@/app/_componentes/estilos";
import { FormularioDeAjustes } from "@/app/ajustes/formulario";
import { leerAjustesParciales } from "@/lib/ajustes";

export default function Ajustes() {
  return (
    <>
      <Encabezado rubro="Configuración" titulo="Ajustes" />
      <Suspense fallback={<p className="text-[15px] text-tenue">Cargando los ajustes…</p>}>
        <Datos />
      </Suspense>
    </>
  );
}

async function Datos() {
  const ajustes = await leerAjustesParciales();

  return (
    <section className={`${TARJETA} @container flex max-w-[900px] flex-col gap-3 p-5`}>
      <span className={RUBRO}>Datos del demo</span>
      <p className="m-0 text-[15px] text-tenue">
        Estos datos viven solo acá: la app y el bot los usan desde el próximo mensaje.
      </p>
      <FormularioDeAjustes ajustes={ajustes} />
    </section>
  );
}
