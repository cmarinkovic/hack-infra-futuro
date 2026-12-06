"use client";

import { useEffect } from "react";
import { revisarPagos } from "@/app/acciones";

const CADA_MS = 15_000;

// En localhost Payku no alcanza el webhook, así que la app le pregunta por los
// pagos mientras la pestaña está a la vista: al volver de pagar, ya está puesto.
export function VigilarPagos() {
  useEffect(() => {
    let enCurso = false;

    const revisar = async () => {
      if (enCurso || document.visibilityState !== "visible") return;
      enCurso = true;
      try {
        await revisarPagos();
      } catch (error) {
        console.error("No se pudo revisar los pagos en Payku", error);
      } finally {
        enCurso = false;
      }
    };

    void revisar();
    const intervalo = setInterval(() => void revisar(), CADA_MS);
    window.addEventListener("focus", revisar);

    return () => {
      clearInterval(intervalo);
      window.removeEventListener("focus", revisar);
    };
  }, []);

  return null;
}
