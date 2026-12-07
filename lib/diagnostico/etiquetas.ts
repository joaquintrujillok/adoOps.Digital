import type { EstadoOportunidad } from "@/db/diag";

export const ETIQUETA_ESTADO: Record<EstadoOportunidad, string> = {
  borrador: "Borrador",
  en_revision: "En revisión",
  publicado: "Publicado",
  recopilando: "Recopilando respuestas",
  cerrado: "Cerrado",
  informe_generado: "Informe generado",
  propuesta_validada: "Propuesta validada",
};

export const CLASE_ESTADO: Record<EstadoOportunidad, string> = {
  borrador: "dg-chip-mute",
  en_revision: "dg-chip-warn",
  publicado: "",
  recopilando: "",
  cerrado: "dg-chip-mute",
  informe_generado: "dg-chip-ok",
  propuesta_validada: "dg-chip-ok",
};

export const fechaCorta = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Santiago" }) : "—";

export const fechaHora = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleString("es-CL", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Santiago" }) : "—";
