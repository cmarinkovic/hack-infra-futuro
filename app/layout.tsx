import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Iconos } from "@/app/_componentes/iconos";
import { Lateral } from "@/app/_componentes/lateral";
import { VigilarPagos } from "@/app/_componentes/vigilar-pagos";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PinPay · cobranza automática",
  description:
    "Cobra tus facturas con recordatorios automáticos por Telegram y links de pago de Payku.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-wrap font-sans">
        <Iconos />
        <VigilarPagos />
        <Lateral />
        <main className="box-border min-w-0 flex-[999_1_560px] px-7 pt-5 pb-12">
          <div className="mx-auto flex max-w-[1180px] flex-col gap-[18px]">{children}</div>
        </main>
      </body>
    </html>
  );
}
