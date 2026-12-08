// Colún · IA en acción — cálculos del tablero de línea base.
//
// Funciones puras sobre `Participante[]`: no leen la base ni el reloj. Así el
// mismo cálculo se prueba contra el insumo y contra lo cargado, y la pantalla
// no puede mostrar una cifra distinta de la que verifica el test.

import {
  CASOS,
  COMPONENTES,
  CUADRANTES,
  DIMENSIONES,
  NOMBRES_NIVEL,
  OPCIONES,
  SIN_CLASIFICAR,
  tieneTarea,
  type CampoOpcion,
  type ConfigMatriz,
  type Cuadrante,
  type Nivel,
  type Participante,
} from "./modelo";

export interface Filtros {
  gerencia?: string;
  nivel?: string;
  /** Equivale a corte "11nov". Se mantiene por compatibilidad con enlaces viejos. */
  sinTardios?: boolean;
  /**
   * Corte de fecha de respuesta. "4nov": solo antes del inicio de las clases
   * (117). "11nov": solo antes del 11-nov (184), cuando ya podía haber clases.
   */
  corte?: Corte;
  /** Estado de la revisión de ejercicios (solo la tabla de personas lo usa). */
  revision?: string;
}

export type Corte = "4nov" | "11nov";
export const CORTES: { id: Corte; nombre: string; nota: string }[] = [
  { id: "4nov", nombre: "Antes del 4-nov", nota: "Solo respuestas previas al inicio de las clases." },
  { id: "11nov", nombre: "Antes del 11-nov", nota: "Excluye a quienes respondieron desde el 11-nov." },
];
const INICIO_CLASES = Date.parse("2026-11-04T00:00:00-03:00");

function dentroDelCorte(p: Participante, f: Filtros): boolean {
  const corte = f.corte ?? (f.sinTardios ? "11nov" : undefined);
  if (corte === "11nov") return !p.tardio;
  if (corte === "4nov") return Date.parse(p.respondidoEn) < INICIO_CLASES;
  return true;
}

export function filtrar(ps: Participante[], f: Filtros): Participante[] {
  return ps.filter(
    (p) =>
      (!f.gerencia || p.gerencia === f.gerencia) &&
      (!f.nivel || p.nivel === f.nivel) &&
      dentroDelCorte(p, f) &&
      (!f.revision || p.revision === f.revision),
  );
}

export const promedio = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export function mediana(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export const r1 = (x: number): number => Math.round(x * 10) / 10;
export const pct = (parte: number, total: number): number => (total ? (parte / total) * 100 : 0);

export function conteoNiveles(ps: Participante[]): Record<Nivel, number> {
  const c = Object.fromEntries(NOMBRES_NIVEL.map((n) => [n, 0])) as Record<Nivel, number>;
  for (const p of ps) c[p.nivel] = (c[p.nivel] ?? 0) + 1;
  return c;
}

export function promediosDimension(ps: Participante[]) {
  return DIMENSIONES.map((d) => {
    const prom = promedio(ps.map((p) => p.dimensiones[d.id]));
    return { ...d, promedio: prom, logro: pct(prom, d.max) };
  });
}

export function promediosComponente(ps: Participante[]) {
  const valor = (p: Participante, id: string) =>
    id === "casos" ? p.casosTotal : (p[id as "ej22" | "ej23" | "ej24"].total);
  return COMPONENTES.map((c) => {
    const prom = promedio(ps.map((p) => valor(p, c.id)));
    return { ...c, promedio: prom, logro: pct(prom, c.max) };
  });
}

export function resumen(ps: Participante[]) {
  const totales = ps.map((p) => p.total);
  const niveles = conteoNiveles(ps);
  const comps = promediosComponente(ps);
  const casos = comps[0].promedio;
  const ejercicios = comps.slice(1).reduce((a, c) => a + c.promedio, 0);
  return {
    n: ps.length,
    promedio: promedio(totales),
    mediana: mediana(totales),
    aplicadoOMas: niveles["Aplicado"] + niveles["Consolidado"],
    usoDiario: ps.filter((p) => p.frecuencia === "E").length,
    referentes: ps.filter((p) => p.referenteInterno).length,
    niveles,
    dimensiones: promediosDimension(ps),
    componentes: comps,
    casosVsEjercicios: { casos, ejercicios },
  };
}

/** Logro por caso situacional (% de aciertos), en el orden del instrumento. */
export function aciertosPorCaso(ps: Participante[]) {
  return CASOS.map((c) => {
    const ok = ps.filter((p) => (p.casos[c.p] ?? 0) > 0).length;
    return { ...c, aciertos: ok, logro: pct(ok, ps.length) };
  });
}

/** Una fila por gerencia, de mayor a menor n; "Sin clasificar" siempre al final. */
export function porGerencia(ps: Participante[]) {
  const grupos = new Map<string, Participante[]>();
  for (const p of ps) grupos.set(p.gerencia, [...(grupos.get(p.gerencia) ?? []), p]);
  return [...grupos.entries()]
    .map(([gerencia, g]) => ({
      gerencia,
      n: g.length,
      promedio: promedio(g.map((p) => p.total)),
      niveles: conteoNiveles(g),
      dimensiones: promediosDimension(g),
      aplicadoOMas: g.filter((p) => p.total >= 60).length,
    }))
    .sort((a, b) => {
      if (a.gerencia === SIN_CLASIFICAR) return 1;
      if (b.gerencia === SIN_CLASIFICAR) return -1;
      return b.n - a.n || a.gerencia.localeCompare(b.gerencia, "es");
    });
}

function ranking(listas: string[][]) {
  const c = new Map<string, number>();
  for (const l of listas) for (const x of l) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c.entries()].map(([brecha, n]) => ({ brecha, n })).sort((a, b) => b.n - a.n);
}

export function bloques(ps: Participante[]) {
  const de = (estado: (p: Participante) => string, brechas: (p: Participante) => string[]) => ({
    recomendado: ps.filter((p) => estado(p) === "Recomendado").length,
    refuerzo: ps.filter((p) => estado(p) === "Requiere refuerzo previo").length,
    pendiente: ps.filter((p) => !["Recomendado", "Requiere refuerzo previo"].includes(estado(p))).length,
    brechas: ranking(ps.filter((p) => estado(p) !== "Recomendado").map(brechas)),
  });
  return {
    productividad: de((p) => p.bloqueProductividad, (p) => p.brechasProductividad),
    diseno: de((p) => p.bloqueDiseno, (p) => p.brechasDiseno),
  };
}

const CAMPO_A_PROP: Record<CampoOpcion, keyof Participante> = {
  acceso_gemini: "accesoGemini",
  frecuencia: "frecuencia",
  usos: "usos",
  autonomia: "autonomia",
  barreras: "barreras",
  intereses: "intereses",
  info_tarea: "infoTarea",
  disposicion: "disposicion",
};

/**
 * Distribución de una pregunta. En las de selección múltiple los porcentajes son
 * sobre personas (no suman 100).
 */
export function distribucion(ps: Participante[], campo: CampoOpcion) {
  const prop = CAMPO_A_PROP[campo];
  return Object.entries(OPCIONES[campo]).map(([letra, texto]) => {
    const n = ps.filter((p) => {
      const v = p[prop];
      return Array.isArray(v) ? v.includes(letra) : v === letra;
    }).length;
    return { letra, texto, n, pct: pct(n, ps.length) };
  });
}

/** Autonomía declarada frente al puntaje promedio medido. */
export function autonomiaVsPuntaje(ps: Participante[]) {
  return Object.entries(OPCIONES.autonomia).map(([letra, texto]) => {
    const g = ps.filter((p) => p.autonomia === letra);
    return { letra, texto, n: g.length, promedio: promedio(g.map((p) => p.total)) };
  });
}

export function cuadranteDe(p: Participante, cfg: ConfigMatriz): Cuadrante {
  const competencia = p.total >= cfg.umbralCompetencia;
  const oportunidad = cfg.oportunidad.includes(p.infoTarea);
  return CUADRANTES.find((c) => c.competencia === competencia && c.oportunidad === oportunidad)!.id;
}

export function matriz(ps: Participante[], cfg: ConfigMatriz) {
  return CUADRANTES.map((c) => {
    const personas = ps.filter((p) => cuadranteDe(p, cfg) === c.id);
    return { ...c, n: personas.length, referentes: personas.filter((p) => p.referenteInterno).length, personas };
  });
}

export function oportunidades(ps: Participante[], cfg: ConfigMatriz) {
  return ps
    .filter(tieneTarea)
    .map((p) => ({ p, cuadrante: cuadranteDe(p, cfg) }))
    .sort((a, b) => a.p.gerencia.localeCompare(b.p.gerencia, "es") || b.p.total - a.p.total);
}

/** Gerencias con su n, en el orden del tablero (para el filtro). */
export function gerencias(ps: Participante[]): { gerencia: string; n: number }[] {
  return porGerencia(ps).map((g) => ({ gerencia: g.gerencia, n: g.n }));
}

/**
 * Los cinco hallazgos del resumen ejecutivo, recalculados con los filtros.
 * Cada uno trae su cifra, su n y el texto que lo afirma.
 */
export function hallazgos(ps: Participante[], cfg: ConfigMatriz) {
  const r = resumen(ps);
  const casosPct = pct(r.casosVsEjercicios.casos, 50);
  const ejPct = pct(r.casosVsEjercicios.ejercicios, 50);
  const intereses = distribucion(ps, "intereses").sort((a, b) => b.n - a.n);
  const activar = ps.filter((p) => cuadranteDe(p, cfg) === "Activar proyecto").length;
  const dispuestos = ps.filter((p) => p.referenteInterno).length;
  const potenciales = ps.filter((p) => p.referenteInterno && p.total >= 60).length;
  return {
    casosPct,
    ejPct,
    brecha: casosPct - ejPct,
    aplicadoOMas: r.aplicadoOMas,
    aplicadoPct: pct(r.aplicadoOMas, r.n),
    prioridades: intereses.slice(0, 2),
    activar,
    activarPct: pct(activar, r.n),
    dispuestos,
    potenciales,
    n: r.n,
  };
}

