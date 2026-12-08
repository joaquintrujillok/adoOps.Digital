// Colún · tabla de personas: búsqueda, orden y CSV. La usan la página y la
// exportación, para que el CSV sea exactamente lo que se ve.

import { cuadranteDe } from "./agregados";
import { DIMENSIONES, type ConfigMatriz, type Participante } from "./modelo";

export const ORDENES = {
  total: (a: Participante, b: Participante) => a.total - b.total,
  correo: (a: Participante, b: Participante) => a.correo.localeCompare(b.correo, "es"),
  gerencia: (a: Participante, b: Participante) => a.gerencia.localeCompare(b.gerencia, "es") || b.total - a.total,
  fecha: (a: Participante, b: Participante) => a.respondidoEn.localeCompare(b.respondidoEn),
} as const;
export type Orden = keyof typeof ORDENES;

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function tablaPersonas(ps: Participante[], q: string, orden: string, dir: string) {
  const t = sinTildes(q.trim());
  const filtradas = t
    ? ps.filter((p) => sinTildes(`${p.correo} ${p.gerencia} ${p.cargo ?? ""}`).includes(t))
    : ps;
  const clave = (orden in ORDENES ? orden : "total") as Orden;
  const cmp = ORDENES[clave];
  // Sin dirección explícita: el puntaje de mayor a menor; lo demás, A→Z.
  const signo = dir === "asc" ? 1 : dir === "desc" ? -1 : clave === "total" ? -1 : 1;
  return [...filtradas].sort((a, b) => signo * cmp(a, b));
}

function celda(v: string | number | boolean | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV con `;` y BOM: Excel en español lo abre en columnas y con tildes. */
export function csvPersonas(ps: Participante[], cfg: ConfigMatriz): string {
  const cab = [
    "Correo",
    "Gerencia",
    "Cargo",
    "Fecha de respuesta",
    "Respondió desde el 11-nov",
    "Total",
    "Nivel",
    ...DIMENSIONES.map((d) => `${d.nombre} (/${d.max})`),
    "Casos (/50)",
    "Ejercicio 22 (/20)",
    "Ejercicio 23 (/20)",
    "Ejercicio 24 (/10)",
    "Productividad",
    "Brechas productividad",
    "Diseño",
    "Brechas diseño",
    "Revisión ejercicios",
    "Cuadrante",
    "Dispuesto a compartir (P25)",
    "Tarea declarada",
  ];
  const filas = ps.map((p) => [
    p.correo,
    p.gerencia,
    p.cargo,
    p.respondidoEn.slice(0, 10),
    p.tardio ? "Sí" : "No",
    p.total,
    p.nivel,
    ...DIMENSIONES.map((d) => p.dimensiones[d.id]),
    p.casosTotal,
    p.ej22.total,
    p.ej23.total,
    p.ej24.total,
    p.bloqueProductividad,
    p.brechasProductividad.join(" | "),
    p.bloqueDiseno,
    p.brechasDiseno.join(" | "),
    p.revision === "preliminar" ? "Preliminar (IA)" : p.revision === "revisada" ? "Revisada" : "Con segunda revisión",
    cuadranteDe(p, cfg),
    p.referenteInterno ? "Sí" : "No",
    p.tareaReal,
  ]);
  return "﻿" + [cab, ...filas].map((f) => f.map(celda).join(";")).join("\r\n") + "\r\n";
}
