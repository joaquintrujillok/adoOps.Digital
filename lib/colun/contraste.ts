// Colún · contraste entre la línea base y la evaluación de salida (Parte 3).
//
// Solo servidor (usa `puntuar`, que conoce la clave). Funciones puras: reciben
// las 221 personas de la línea base ya revisadas y las filas de salida, y
// devuelven lo que la vista muestra. Se prueban en `tests/colun-salida.test.ts`.
//
// Reglas del encargo:
// - El cambio de competencias solo usa pares con la corrección de salida completa.
// - Lo declarado (adopción, tiempos, mejoras percibidas) se reporta aparte de lo
//   verificado (puntaje de los casos y ejercicios corregidos).
// - No hay grupo de comparación: un cambio no prueba que lo causó el programa.

import { cuadranteDe, mediana, promedio } from "./agregados";
import type { Respuestas, Tiempos } from "./instrumento-salida";
import { DIMENSIONES, NOMBRES_NIVEL, OPCIONES, type ConfigMatriz, type Cuadrante, type DimensionId, type Nivel, type Participante } from "./modelo";
import { puntuar, type PuntajeSalida } from "./salida";
import type { FilaSalida } from "./salida-datos";

export const BLOQUES_SALIDA = [
  { id: "A", nombre: "Intermedio" },
  { id: "B", nombre: "Avanzado" },
  { id: "C", nombre: "Ambos bloques" },
] as const;

/**
 * Filtro de bloque del contraste. Por defecto (`""`) solo quienes cursaron algún
 * bloque: quien declara "Ninguno de los dos" (P2 = D) no puede mostrar impacto
 * del programa, y mezclarlo diluye o infla los indicadores.
 */
export const OPCIONES_BLOQUE = [
  { id: "", nombre: "Cursaron algún bloque" },
  ...BLOQUES_SALIDA,
  { id: "D", nombre: "No cursaron ninguno" },
  { id: "todos", nombre: "Todos, incluso quienes no cursaron" },
] as const;
export const CURSARON = ["A", "B", "C"];

export interface Par {
  f: FilaSalida;
  s: PuntajeSalida;
  /** null = el correo no está en la línea base. */
  p: Participante | null;
}

export interface FiltrosContraste {
  gerencia?: string;
  /** Ver `OPCIONES_BLOQUE`: vacío = cursaron (A, B o C); "todos" = sin filtro. */
  bloque?: string;
}

/** Une cada salida enviada con su línea base por id de participante. */
export function emparejar(todos: Participante[], filas: FilaSalida[]): Par[] {
  const porId = new Map(todos.map((p) => [p.id, p]));
  return filas
    .filter((f) => f.estado === "completa")
    .map((f) => ({ f, s: puntuar(f.respuestas, f.correccion, f.sugerencia), p: f.participanteId === null ? null : (porId.get(f.participanteId) ?? null) }));
}

/**
 * `base` es la línea base con los filtros globales del tablero aplicados. Si
 * hay filtros (base < todos), las salidas sin pareja quedan fuera: no se puede
 * saber su gerencia ni su corte de fecha.
 */
export function filtrarPares(pares: Par[], base: Participante[], hayFiltroBase: boolean, f: FiltrosContraste): Par[] {
  const ids = new Set(base.map((p) => p.id));
  return pares.filter(
    (x) =>
      (x.p ? ids.has(x.p.id) : !hayFiltroBase && !f.gerencia) &&
      (!f.gerencia || x.p?.gerencia === f.gerencia) &&
      enBloque(x.f.respuestas.p2, f.bloque),
  );
}

function enBloque(p2: unknown, filtro: string | undefined): boolean {
  if (filtro === "todos") return true;
  if (!filtro) return CURSARON.includes(p2 as string);
  return p2 === filtro;
}

// ── Pareja con la línea base ────────────────────────────────────────────────

function distancia(a: string, b: string): number {
  const fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = fila[0];
    fila[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const arriba = fila[j];
      fila[j] = Math.min(fila[j] + 1, fila[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = arriba;
    }
  }
  return fila[b.length];
}

/**
 * Personas de la línea base cuyo correo se parece al de una salida sin pareja:
 * mismo usuario con otro dominio, o pocas letras de diferencia. Solo sugiere;
 * vincular lo decide una persona. Excluye a quien ya tiene una salida.
 */
export function candidatosPareja(correo: string, todos: Participante[], yaVinculados: Set<number>, max = 3) {
  const c = correo.toLowerCase().trim();
  const usuario = c.split("@")[0];
  return todos
    .filter((p) => !yaVinculados.has(p.id))
    .map((p) => ({ p, d: p.correo.split("@")[0] === usuario ? 0 : distancia(c, p.correo) }))
    .filter((x) => x.d <= Math.max(3, Math.floor(c.length / 6)))
    .sort((a, b) => a.d - b.d)
    .slice(0, max);
}

const pctDe = (n: number, d: number) => (d ? (n / d) * 100 : 0);
const resp = (r: Respuestas, id: string) => r[id];
const tiene = (v: unknown, letra: string) => (Array.isArray(v) ? v.includes(letra) : v === letra);

// ── Competencias (verificado) ───────────────────────────────────────────────

export interface Competencias {
  n: number;
  inicial: number;
  final: number;
  dimensiones: { id: DimensionId; nombre: string; inicial: number; final: number }[];
  /** movimiento[nivel inicial][nivel final] = personas. */
  movimiento: Record<Nivel, Record<Nivel, number>>;
  suben: number;
  bajan: number;
  /** Pares cuyo puntaje de salida usa la propuesta de la IA en algún ejercicio. */
  preliminares: number;
}

export function competencias(pares: Par[]): Competencias {
  const xs = pares.filter((x) => x.p && x.s.total !== null) as (Par & { p: Participante })[];
  const movimiento = Object.fromEntries(
    NOMBRES_NIVEL.map((a) => [a, Object.fromEntries(NOMBRES_NIVEL.map((b) => [b, 0]))]),
  ) as Competencias["movimiento"];
  let suben = 0;
  let bajan = 0;
  for (const x of xs) {
    const a = NOMBRES_NIVEL.indexOf(x.p.nivel);
    const b = NOMBRES_NIVEL.indexOf(x.s.nivel!);
    movimiento[x.p.nivel][x.s.nivel!]++;
    if (b > a) suben++;
    if (b < a) bajan++;
  }
  return {
    n: xs.length,
    inicial: promedio(xs.map((x) => x.p.total)),
    final: promedio(xs.map((x) => x.s.total!)),
    dimensiones: DIMENSIONES.map((d) => ({
      id: d.id,
      nombre: d.nombre,
      inicial: pctDe(promedio(xs.map((x) => x.p.dimensiones[d.id])), d.max),
      final: pctDe(promedio(xs.map((x) => x.s.dimensiones[d.id]!)), d.max),
    })),
    movimiento,
    suben,
    bajan,
    preliminares: xs.filter((x) => x.s.preliminares.length > 0).length,
  };
}

// ── Adopción (declarado) ────────────────────────────────────────────────────

/**
 * Qué dirección es buena, por opción: 1 = mejor si sube, −1 = mejor si baja,
 * 0 = intermedia (no se juzga). Sin esto, "+8 pp" no dice si es bueno o malo:
 * más "Nunca" es peor, más "Todos los días" es mejor.
 */
export const POLARIDAD: Record<string, Record<string, 1 | -1 | 0>> = {
  frecuencia: { A: -1, B: -1, C: 0, D: 1, E: 1 },
  usos: { A: 1, B: 1, C: 1, D: 1, E: 1, F: 1, G: 1, H: -1 },
  autonomia: { A: -1, B: -1, C: 0, D: 1, E: 1 },
  barreras: { A: -1, B: -1, C: -1, D: -1, E: -1, F: -1, G: -1, H: 1, I: -1 },
  acceso_gemini: { A: 1, B: -1, C: -1, D: -1 },
};

/** Indicador resumen por pregunta: el grupo de opciones "deseable". */
const RESUMEN: Record<string, { letras: string[]; texto: string }> = {
  frecuencia: { letras: ["D", "E"], texto: "usa IA tres o más veces por semana" },
  usos: { letras: ["F", "G"], texto: "crea asistentes o automatiza tareas" },
  autonomia: { letras: ["D", "E"], texto: "organiza flujos o configura asistentes" },
  barreras: { letras: ["H"], texto: "no encuentra dificultades relevantes" },
  acceso_gemini: { letras: ["A"], texto: "accede a Gemini sin restricciones" },
};

const ADOPCION = [
  { salida: "p16", inicial: "P6", campo: "frecuencia", titulo: "Frecuencia de uso", multiple: false, de: (p: Participante) => p.frecuencia },
  { salida: "p17", inicial: "P7", campo: "usos", titulo: "Tareas en que usa IA", multiple: true, de: (p: Participante) => p.usos },
  { salida: "p18", inicial: "P8", campo: "autonomia", titulo: "Autonomía", multiple: false, de: (p: Participante) => p.autonomia },
  { salida: "p19", inicial: "P9", campo: "barreras", titulo: "Dificultades", multiple: true, de: (p: Participante) => p.barreras },
  { salida: "p20", inicial: "P5", campo: "acceso_gemini", titulo: "Acceso a Gemini", multiple: false, de: (p: Participante) => p.accesoGemini },
] as const;

export interface FilaAdopcion {
  letra: string;
  texto: string;
  inicial: number;
  final: number;
  polaridad: 1 | -1 | 0;
}
export interface Adopcion {
  pregunta: string;
  titulo: string;
  multiple: boolean;
  n: number;
  filas: FilaAdopcion[];
  /** % con alguna de las opciones deseables, antes y después. Siempre: mejor si sube. */
  resumen: { texto: string; inicial: number; final: number };
}

/** % por opción, antes y después, solo en pares. Diferencia en puntos porcentuales. */
export function adopcion(pares: Par[]): Adopcion[] {
  const xs = pares.filter((x) => x.p) as (Par & { p: Participante })[];
  return ADOPCION.map((a) => {
    const r = RESUMEN[a.campo];
    const alguna = (v: unknown) => r.letras.some((l) => tiene(v, l));
    return {
      pregunta: `${a.salida.toUpperCase()} salida vs ${a.inicial} inicial`,
      titulo: a.titulo,
      multiple: a.multiple,
      n: xs.length,
      filas: Object.entries(OPCIONES[a.campo]).map(([letra, texto]) => ({
        letra,
        texto,
        inicial: pctDe(xs.filter((x) => tiene(a.de(x.p), letra)).length, xs.length),
        final: pctDe(xs.filter((x) => tiene(resp(x.f.respuestas, a.salida), letra)).length, xs.length),
        polaridad: POLARIDAD[a.campo]?.[letra] ?? 0,
      })),
      resumen: {
        texto: r.texto,
        inicial: pctDe(xs.filter((x) => alguna(a.de(x.p))).length, xs.length),
        final: pctDe(xs.filter((x) => alguna(resp(x.f.respuestas, a.salida))).length, xs.length),
      },
    };
  });
}

// ── Transferencia e impacto (declarado) ─────────────────────────────────────

export interface Transferencia {
  n: number;
  /** P22 D, E o F: la probó en una tarea real o más. */
  aplicada: number;
  /** P22 E o F: la usa repetidamente o está incorporada al proceso. */
  sostenida: number;
  distribucion: { letra: string; n: number }[];
}

export function transferencia(pares: Par[]): Transferencia {
  const n = pares.length;
  const de = (ls: string[]) => pares.filter((x) => ls.includes(x.f.respuestas.p22 as string)).length;
  return {
    n,
    aplicada: pctDe(de(["D", "E", "F"]), n),
    sostenida: pctDe(de(["E", "F"]), n),
    distribucion: ["A", "B", "C", "D", "E", "F"].map((l) => ({ letra: l, n: de([l]) })),
  };
}

export interface ImpactoTiempo {
  tipo: "registrado" | "estimado";
  n: number;
  /** Minutos ahorrados por ejecución (antes − después). */
  medianaPorEjecucion: number;
  /** Horas al mes = (antes − después) × frecuencia / 60, solo quien informó frecuencia. */
  medianaHorasMes: number | null;
  nMes: number;
}

export function impactoTiempo(pares: Par[]): { tipos: ImpactoTiempo[]; noMedido: number; noAplica: number } {
  const ts = pares.map((x) => x.f.respuestas.p24 as Tiempos | undefined).filter(Boolean) as Tiempos[];
  const tipos = (["registrado", "estimado"] as const).map((tipo) => {
    const xs = ts.filter((t) => t.tipo === tipo && t.antes !== null && t.despues !== null);
    const mes = xs.filter((t) => t.frecuencia !== null).map((t) => ((t.antes! - t.despues!) * t.frecuencia!) / 60);
    return {
      tipo,
      n: xs.length,
      medianaPorEjecucion: mediana(xs.map((t) => t.antes! - t.despues!)),
      medianaHorasMes: mes.length ? mediana(mes) : null,
      nMes: mes.length,
    };
  });
  return {
    tipos,
    noMedido: ts.filter((t) => t.tipo === "no_medido").length,
    noAplica: ts.filter((t) => t.tipo === "no_aplica").length,
  };
}

export const ASPECTOS_P25 = [
  { id: "calidad", texto: "Calidad y exactitud del entregable" },
  { id: "errores", texto: "Errores o retrabajo" },
  { id: "informacion", texto: "Acceso y análisis de información" },
  { id: "decisiones", texto: "Oportunidad de las decisiones" },
] as const;

/** % que declara mejora (algo o considerable), sobre quienes observaron algo (excluye "no observado"). */
export function mejoras(pares: Par[]) {
  return ASPECTOS_P25.map((a) => {
    const vs = pares.map((x) => (x.f.respuestas.p25 as Record<string, string> | undefined)?.[a.id]).filter(Boolean) as string[];
    const observados = vs.filter((v) => v !== "no_observado");
    const mejora = observados.filter((v) => v === "mejoro_algo" || v === "mejoro_mucho").length;
    return { ...a, n: observados.length, noObservado: vs.length - observados.length, pct: pctDe(mejora, observados.length) };
  });
}

export function evidencia(pares: Par[]) {
  return ["A", "B", "C", "D", "E", "F"].map((l) => ({ letra: l, n: pares.filter((x) => x.f.respuestas.p26 === l).length }));
}

export function utilidad(pares: Par[]) {
  const vs = pares.map((x) => x.f.respuestas.p27 as string | undefined).filter((v) => v && v !== "NA") as string[];
  return { n: vs.length, pct45: pctDe(vs.filter((v) => v === "4" || v === "5").length, vs.length) };
}

// ── Por bloque cursado ──────────────────────────────────────────────────────

export function porBloque(pares: Par[]) {
  return BLOQUES_SALIDA.map((b) => {
    const xs = pares.filter((x) => x.f.respuestas.p2 === b.id);
    const c = competencias(xs);
    return { ...b, n: xs.length, nCompetencias: c.n, inicial: c.inicial, final: c.final, aplicada: transferencia(xs).aplicada };
  });
}

// ── Matriz actualizada ──────────────────────────────────────────────────────

/** Oportunidad al cierre: identificó al menos una aplicación concreta (P22 B a F). */
const oportunidadFinal = (r: Respuestas) => typeof r.p22 === "string" && r.p22 !== "A";

export function matrizActualizada(pares: Par[], cfg: ConfigMatriz) {
  const xs = pares.filter((x) => x.p && x.s.total !== null) as (Par & { p: Participante })[];
  return xs.map((x) => {
    const antes = cuadranteDe(x.p, cfg);
    const comp = x.s.total! >= cfg.umbralCompetencia;
    const op = oportunidadFinal(x.f.respuestas);
    const despues: Cuadrante = comp ? (op ? "Activar proyecto" : "Movilizar talento") : op ? "Desarrollar capacidades" : "Alfabetizar";
    return { par: x, antes, despues, cambia: antes !== despues };
  });
}
