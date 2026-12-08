// Colún · lo que toda pantalla del tablero necesita: la sesión, los datos y los
// filtros de la URL. `cache` evita leer la base dos veces en una misma petición
// (el layout y la página piden lo mismo).

import { cache } from "react";
import { requireSession } from "@/lib/dashboard360/auth.actions";
import { puedePublicar } from "@/lib/dashboard360/session";
import { CORTES, filtrar, type Corte, type Filtros } from "./agregados";
import { leerConfig, listarParticipantes } from "./datos";
import { ESTADOS_REVISION, NOMBRES_NIVEL } from "./modelo";

export type ParamsColun = Record<string, string | string[] | undefined>;

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export const datosColun = cache(async () => {
  const sesion = await requireSession();
  const [todos, config] = await Promise.all([listarParticipantes(), leerConfig()]);
  /** Solo admin o gerente cambian umbrales y el aviso preliminar. */
  const editor = puedePublicar(sesion);
  return { todos, config, editor };
});

export function leerFiltros(sp: ParamsColun): Filtros {
  const nivel = uno(sp.nivel);
  return {
    gerencia: uno(sp.gerencia) || undefined,
    nivel: (NOMBRES_NIVEL as string[]).includes(nivel) ? nivel : undefined,
    corte: (CORTES.some((c) => c.id === uno(sp.corte)) ? uno(sp.corte) : uno(sp.tardios) === "no" ? "11nov" : undefined) as
      | Corte
      | undefined,
    revision: ESTADOS_REVISION.some((e) => e.id === uno(sp.revision)) ? uno(sp.revision) : undefined,
  };
}

export async function cargar(searchParams: Promise<ParamsColun>) {
  const sp = await searchParams;
  const { todos, config } = await datosColun();
  const filtros = leerFiltros(sp);
  return { todos, config, filtros, ps: filtrar(todos, filtros), sp, uno: (k: string) => uno(sp[k]) };
}

export const fmt1 = (x: number) => x.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const fmt0 = (x: number) => Math.round(x).toLocaleString("es-CL");
export const fmtPct = (x: number) => `${Math.round(x).toLocaleString("es-CL")}%`;

/** Mantiene los filtros globales al armar un enlace a otra vista del tablero. */
export function conFiltros(ruta: string, sp: ParamsColun, extra: Record<string, string | undefined> = {}) {
  const q = new URLSearchParams();
  for (const k of ["gerencia", "nivel", "corte", "tardios"]) {
    const v = uno(sp[k]);
    if (v) q.set(k, v);
  }
  for (const [k, v] of Object.entries(extra)) {
    if (v) q.set(k, v);
    else q.delete(k);
  }
  const s = q.toString();
  return s ? `${ruta}?${s}` : ruta;
}

export const COLOR_NIVEL: Record<string, string> = {
  Inicial: "var(--colun-rojo)",
  "En desarrollo": "var(--colun-ambar)",
  Aplicado: "var(--colun-verde-claro)",
  Consolidado: "var(--colun-verde)",
};

export const COLOR_CUADRANTE: Record<string, string> = {
  "Activar proyecto": "var(--colun-verde)",
  "Movilizar talento": "var(--colun-verde-claro)",
  "Desarrollar capacidades": "var(--colun-ambar)",
  Alfabetizar: "var(--colun-rojo)",
};

/** Revisión de ejercicios: ámbar mientras es preliminar, verde cuando ya pasó por el equipo. */
export const COLOR_REVISION: Record<string, string> = {
  preliminar: "var(--colun-ambar)",
  revisada: "var(--colun-verde-claro)",
  segunda: "var(--colun-verde)",
};
