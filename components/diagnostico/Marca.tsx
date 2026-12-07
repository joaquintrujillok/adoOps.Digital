// La marca del tenant como variables CSS y como logotipo. Lo único de la
// interfaz que sabe de colores: el resto lee `var(--m-*)` (diag.css).

import type { CSSProperties } from "react";
import type { MarcaTenant } from "@/db/diag";

export function estiloMarca(m: MarcaTenant): CSSProperties {
  return {
    "--m-pri": m.colorPrimario,
    "--m-acc": m.colorAcento,
    "--m-bg": m.colorFondo,
    "--m-txt": m.colorTexto,
  } as CSSProperties;
}

export function Logo({ marca }: { marca: MarcaTenant }) {
  // eslint-disable-next-line @next/next/no-img-element
  return marca.logoUrl ? <img src={marca.logoUrl} alt={marca.nombre} /> : <span>{marca.nombre}</span>;
}
