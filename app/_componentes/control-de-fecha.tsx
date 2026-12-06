import { correrAgente, verOtroDia } from "@/app/acciones";
import { hoyDelDemo } from "@/app/_demo/reloj";
import { Icono } from "@/app/_componentes/iconos";

export async function ControlDeFecha() {
  const hoy = await hoyDelDemo();

  return (
    <form
      action={correrAgente}
      className="flex flex-col gap-2 rounded-[14px] bg-white/[.08] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)]"
    >
      <label className="flex flex-col gap-1.5 text-[13px] text-salvia">
        Fecha del demo
        <input
          type="date"
          name="hoy"
          defaultValue={hoy}
          required
          className="h-9 rounded-[10px] border-0 bg-white px-2.5 text-[15px] text-tinta"
        />
      </label>
      <div className="flex flex-col gap-1.5">
        <button
          type="submit"
          className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-white text-[14px] font-semibold text-bosque"
        >
          <Icono nombre="send" tamano={15} />
          Correr agente
        </button>
        <button
          type="submit"
          formAction={verOtroDia}
          className="enlace-nav h-9 whitespace-nowrap rounded-[10px] text-[14px] font-medium text-nieve-2 shadow-[inset_0_0_0_1px_rgba(255,255,255,.16)]"
        >
          Solo ver ese día
        </button>
      </div>
    </form>
  );
}
