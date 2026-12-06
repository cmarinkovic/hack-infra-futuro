import { formatearFecha, formatearMonto } from "@/lib/cobranza/formato";
import type { Factura, Hito } from "@/lib/cobranza/modelo";
import { diasDeAtraso, secuenciaDeCobro, vencimiento } from "@/lib/cobranza/reglas";
import { gemini, modelo } from "@/lib/gemini";

const INSTRUCCIONES = `
Escribes recordatorios de pago que una pyme chilena envía por Telegram a sus clientes.

Recibes los datos de una factura y el motivo del mensaje. Escribe solo el cuerpo del recordatorio:
- En español de Chile, cordial y directo, tratando al cliente de usted.
- En 2 o 3 frases, en texto plano: Telegram muestra los asteriscos y otros símbolos tal cual.
- Con el folio, el monto y la fecha de vencimiento exactamente como vienen en los datos.
- Termina con el vencimiento o un agradecimiento. La app agrega después de tu texto la línea "Puede pagarla aquí: <link>", que ya invita a pagar.
`.trim();

const MOTIVOS: Record<Hito, string> = {
  ingreso: "la factura se acaba de emitir",
  "D-7": "la factura vence en 7 días",
  "D-2": "la factura vence en 2 días",
};

export async function redactarRecordatorio(factura: Factura, hito: Hito): Promise<string> {
  const cuerpo = await redactarConGemini(factura, hito).catch((error: unknown) => {
    console.error("Gemini no pudo redactar el recordatorio; se usa la plantilla", error);
    return plantillaDeRecordatorio(factura, hito);
  });
  return adjuntarLinkDePago(cuerpo, factura);
}

export function adjuntarLinkDePago(cuerpo: string, factura: Factura): string {
  return `${cuerpo}\n\nPuede pagarla aquí: ${factura.urlPago}`;
}

export function borradorDeRecordatorio(factura: Factura, hoy: string): string {
  const pasos = secuenciaDeCobro(factura, hoy);
  const pendiente =
    pasos.find((paso) => paso.estado === "en_curso") ??
    pasos.find((paso) => paso.estado === "programado");

  return pendiente
    ? plantillaDeRecordatorio(factura, pendiente.hito)
    : plantillaDeFacturaVencida(factura, hoy);
}

function plantillaDeFacturaVencida(factura: Factura, hoy: string): string {
  const { monto, vence } = describir(factura);
  const dias = diasDeAtraso(factura, hoy);
  const atraso = dias === 1 ? "1 día" : `${dias} días`;

  return `Hola, ${factura.cliente.nombre}. La factura N° ${factura.folio} por ${monto} venció el ${vence} y lleva ${atraso} de atraso. Le agradecemos regularizarla.`;
}

async function redactarConGemini(factura: Factura, hito: Hito): Promise<string> {
  const datos = describir(factura);
  const respuesta = await gemini().models.generateContent({
    model: modelo(),
    contents: [
      `Motivo: ${MOTIVOS[hito]}`,
      `Cliente: ${factura.cliente.nombre}`,
      `Folio: ${factura.folio}`,
      `Monto: ${datos.monto}`,
      `Vence: ${datos.vence}`,
    ].join("\n"),
    config: { systemInstruction: INSTRUCCIONES },
  });

  const texto = respuesta.text?.trim();
  if (!texto) throw new Error(`Gemini respondió sin texto para la factura ${factura.id}`);
  return texto;
}

export function plantillaDeRecordatorio(factura: Factura, hito: Hito): string {
  const { monto, vence } = describir(factura);
  const saludo = `Hola, ${factura.cliente.nombre}.`;

  if (hito === "ingreso") {
    return `${saludo} Le enviamos la factura N° ${factura.folio} por ${monto}, con vencimiento el ${vence}.`;
  }
  const dias = hito === "D-7" ? 7 : 2;
  return `${saludo} Le recordamos que la factura N° ${factura.folio} por ${monto} vence el ${vence}, en ${dias} días.`;
}

function describir(factura: Factura) {
  return {
    monto: formatearMonto(factura.monto),
    vence: formatearFecha(vencimiento(factura)),
  };
}
