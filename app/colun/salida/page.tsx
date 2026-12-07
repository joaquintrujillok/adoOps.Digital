// Colún · evaluación de salida del programa IA en acción (diciembre 2026).
//
// Pública por enlace y sin login: Pablo (Colún) la envía por correo. Se viste
// con la marca de colun.cl y no muestra nada de adoOps: quien responde es un
// trabajador de Colún contestando una evaluación de su empresa.
//
// La página no lee la base: todo lo que depende de la persona lo pide el
// formulario a `/api/colun/salida` una vez que ingresa su correo.

import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import FormSalida from "@/components/colun/FormSalida";
import "./salida.css";

export const metadata: Metadata = {
  title: "Evaluación de salida · IA en acción Colun",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ec4f51" };

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-montserrat",
  display: "swap",
});

export default function PaginaSalida() {
  return (
    <div className={`cs-root ${montserrat.variable}`}>
      <FormSalida />
    </div>
  );
}
