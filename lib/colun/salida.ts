// Colún · evaluación de salida — clave, rúbrica y puntuación.
//
// SOLO SERVIDOR. Contiene la clave de los casos (pauta_salida.md, uso interno):
// ningún componente "use client" puede importar este archivo. El formulario usa
// `instrumento-salida.ts`, que no la tiene.
//
// Funciones puras: se prueban en `tests/colun-salida.test.ts`.

import { nivelDe, type DimensionId, type Nivel } from "./modelo";
import type { Respuestas } from "./instrumento-salida";

/** Pregunta de salida → clave, pregunta inicial equivalente y dimensión. */
export const CASOS_SALIDA = [
  { p: "p3", inicial: "p12", clave: "B", dim: "instrucciones_validacion" },
  { p: "p4", inicial: "p13", clave: "D", dim: "instrucciones_validacion" },
  { p: "p5", inicial: "p14", clave: "C", dim: "procesos_soluciones" },
  { p: "p6", inicial: "p15", clave: "A", dim: "seguridad_criterio" },
  { p: "p7", inicial: "p16", clave: "D", dim: "seguridad_criterio" },
  { p: "p8", inicial: "p17", clave: "B", dim: "seguridad_criterio" },
  { p: "p9", inicial: "p18", clave: "C", dim: "procesos_soluciones" },
  { p: "p10", inicial: "p19", clave: "A", dim: "procesos_soluciones" },
  { p: "p11", inicial: "p20", clave: "D", dim: "asistentes" },
  { p: "p12", inicial: "p21", clave: "B", dim: "procesos_soluciones" },
] as const satisfies readonly { p: string; inicial: string; clave: string; dim: DimensionId }[];

export const EJERCICIOS_SALIDA = [
  {
    id: "ej13",
    p: "p13",
    inicial: "ej22",
    nombre: "Ejercicio 13 · instrucción",
    dim: "instrucciones_validacion",
    max: 20,
    criterios: [
      "Objetivo y audiencia.",
      "Fuentes, definiciones y contexto.",
      "Formato y contenido del entregable.",
      "Fechas faltantes, comprobación de cálculos y límites a la invención.",
    ],
  },
  {
    id: "ej14",
    p: "p14",
    inicial: "ej23",
    nombre: "Ejercicio 14 · análisis de proceso",
    dim: "procesos_soluciones",
    max: 20,
    criterios: [
      "Problema, usuario y proceso actual.",
      "Información requerida y disponibilidad.",
      "Aporte específico de IA y control pertinente.",
      "Métrica y comparación antes y después.",
    ],
  },
  {
    id: "ej15",
    p: "p15",
    inicial: "ej24",
    nombre: "Ejercicio 15 · diseño de asistente",
    dim: "asistentes",
    max: 10,
    criterios: ["Propósito, contexto y fuentes del asistente.", "Salida esperada, límites y revisión humana."],
  },
] as const;
export type EjercicioId = (typeof EJERCICIOS_SALIDA)[number]["id"];

export const ANCLAJES = [
  { valor: 0, texto: "ausente o inadecuado" },
  { valor: 2, texto: "mencionado de forma vaga" },
  { valor: 3, texto: "pertinente pero incompleto" },
  { valor: 5, texto: "explícito y aplicable" },
] as const;
export const VALORES_RUBRICA = ANCLAJES.map((a) => a.valor) as number[];

export interface CorreccionEjercicio {
  criterios: number[];
  por: string;
  en: string;
}
export type Correcciones = Partial<Record<EjercicioId, CorreccionEjercicio>>;

export interface SugerenciaIA {
  puntajes: Partial<Record<EjercicioId, number[]>>;
  motivos: Partial<Record<EjercicioId, string>>;
  modelo: string;
  en: string;
}

/** Valida un arreglo de puntajes para un ejercicio: largo exacto y solo 0/2/3/5. */
export function criteriosValidos(id: EjercicioId, v: unknown): v is number[] {
  const ej = EJERCICIOS_SALIDA.find((e) => e.id === id)!;
  return Array.isArray(v) && v.length === ej.criterios.length && v.every((x) => VALORES_RUBRICA.includes(x as number));
}

export interface PuntajeSalida {
  casos: Record<string, 0 | 5>;
  casosTotal: number;
  ejercicios: Record<EjercicioId, number | null>;
  /** Ejercicios sin corrección humana ni propuesta de la IA. */
  pendientes: EjercicioId[];
  /** Ejercicios puntuados con la propuesta de la IA, aún sin revisión humana. */
  preliminares: EjercicioId[];
  /** Por dimensión; null si depende de un ejercicio sin corregir. */
  dimensiones: Record<DimensionId, number | null>;
  /** null = pendiente de corrección. Nunca se imputa cero. */
  total: number | null;
  nivel: Nivel | null;
  bloqueProductividad: "Recomendado" | "Requiere refuerzo" | null;
  bloqueDiseno: "Recomendado" | "Requiere refuerzo" | null;
}

const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Puntaje de salida. Por ejercicio manda la corrección humana; si no hay, la
 * propuesta de la IA cuenta como **preliminar** (igual que la precorrección de
 * la línea base) y queda listada en `preliminares`. Sin ninguna de las dos, el
 * ejercicio queda pendiente y el total también: nunca se imputa cero.
 */
export function puntuar(r: Respuestas, corr: Correcciones | null | undefined, sug?: SugerenciaIA | null): PuntajeSalida {
  const casos: Record<string, 0 | 5> = {};
  for (const c of CASOS_SALIDA) casos[c.p] = r[c.p] === c.clave ? 5 : 0;
  const casosTotal = suma(Object.values(casos));

  const ejercicios = {} as Record<EjercicioId, number | null>;
  const pendientes: EjercicioId[] = [];
  const preliminares: EjercicioId[] = [];
  for (const e of EJERCICIOS_SALIDA) {
    const c = corr?.[e.id];
    const ia = sug?.puntajes[e.id];
    if (c && criteriosValidos(e.id, c.criterios)) ejercicios[e.id] = suma(c.criterios);
    else if (ia && criteriosValidos(e.id, ia)) {
      ejercicios[e.id] = suma(ia);
      preliminares.push(e.id);
    } else {
      ejercicios[e.id] = null;
      pendientes.push(e.id);
    }
  }

  const dimensiones = {} as Record<DimensionId, number | null>;
  for (const d of ["instrucciones_validacion", "procesos_soluciones", "seguridad_criterio", "asistentes"] as DimensionId[]) {
    const deCasos = suma(CASOS_SALIDA.filter((c) => c.dim === d).map((c) => casos[c.p]));
    const ejs = EJERCICIOS_SALIDA.filter((e) => e.dim === d);
    dimensiones[d] = ejs.some((e) => ejercicios[e.id] === null) ? null : deCasos + suma(ejs.map((e) => ejercicios[e.id] as number));
  }

  const total = pendientes.length ? null : casosTotal + suma(EJERCICIOS_SALIDA.map((e) => ejercicios[e.id] as number));

  let bloqueProductividad: PuntajeSalida["bloqueProductividad"] = null;
  let bloqueDiseno: PuntajeSalida["bloqueDiseno"] = null;
  if (total !== null) {
    // Pauta §4: en salida la pregunta de seguridad obligatoria es la 6.
    const prod =
      total >= 60 &&
      (dimensiones.instrucciones_validacion as number) >= 18 &&
      (ejercicios.ej13 as number) >= 10 &&
      (dimensiones.seguridad_criterio as number) >= 10 &&
      casos.p6 === 5;
    const dis =
      prod &&
      total >= 75 &&
      (dimensiones.procesos_soluciones as number) >= 28 &&
      (ejercicios.ej14 as number) >= 15 &&
      (dimensiones.asistentes as number) >= 10;
    bloqueProductividad = prod ? "Recomendado" : "Requiere refuerzo";
    bloqueDiseno = dis ? "Recomendado" : "Requiere refuerzo";
  }

  return {
    casos,
    casosTotal,
    ejercicios,
    pendientes,
    preliminares,
    dimensiones,
    total,
    nivel: total === null ? null : nivelDe(total),
    bloqueProductividad,
    bloqueDiseno,
  };
}
