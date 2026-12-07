// Motor de reglas del diagnóstico: determinista y reproducible.
//
// Separado de la IA a propósito (principio 1 del documento de Nelson): la IA
// propone textos —contextualiza escenarios y redacta informes—, pero el
// puntaje, el nivel, las alertas y la clave salen SOLO de acá. Nada en este
// archivo llama a un modelo, lee la base ni depende de la hora.
//
// Mismo conjunto de respuestas → mismo resultado. Lo comprueba
// `tests/diagnostico/motor.test.ts`.

import { UMBRALES } from "./config";
import {
  NO_SE,
  type Adaptacion,
  type Instrumento,
  type InstrumentoParticipante,
  type InstrumentoPublicado,
  type ItemCaso,
  type Levantamiento,
  type PreguntaContexto,
  type Profundidad,
  type Respuestas,
  type Resultado,
  type ResultadoDimension,
} from "./tipos";

// ─── Campos entre corchetes ──────────────────────────────────────────────────

const CORCHETE = /\[[^\]]+\]/g;

/** Los campos entre corchetes de un texto, sin repetir. */
export function corchetes(texto: string): string[] {
  return [...new Set(texto.match(CORCHETE) ?? [])];
}

/** Todos los campos entre corchetes de un instrumento (enunciados, opciones, instrucción). */
export function corchetesDe(inst: Instrumento): string[] {
  const textos = [
    inst.instruccion_visible,
    ...inst.items.flatMap((i) => [i.enunciado, ...Object.values(i.opciones)]),
    inst.modulo_profundo?.consigna ?? "",
  ];
  return [...new Set(textos.flatMap(corchetes))];
}

export function rellenar(texto: string, valores: Record<string, string>): string {
  return texto.replace(CORCHETE, (m) => valores[m]?.trim() || m);
}

// ─── De la plantilla a la versión publicada ──────────────────────────────────

/**
 * Arma la versión que se publica. **Lo único que lee de `adaptacion` son
 * textos.** Clave, puntos, dimensión, alternativas, pesos y niveles se copian
 * siempre de la plantilla `base`, aunque la adaptación traiga otra cosa: si una
 * IA o un vendedor intentan cambiar una clave, el cambio no tiene por dónde
 * entrar. Lo comprueba `tests/diagnostico/adaptacion.test.ts`.
 */
export function aplicarAdaptacion(
  base: Instrumento,
  adaptacion: Adaptacion,
  lev: Levantamiento,
  profundidad: Profundidad,
): InstrumentoPublicado {
  const v = adaptacion.valores ?? {};
  const items: ItemCaso[] = base.items.map((b) => ({
    id: b.id,
    tipo: "caso",
    dimension: b.dimension,
    puntos: b.puntos,
    clave: b.clave,
    no_se: b.no_se,
    enunciado: rellenar(adaptacion.enunciados?.[b.id]?.trim() || b.enunciado, v),
    opciones: Object.fromEntries(Object.entries(b.opciones).map(([l, t]) => [l, rellenar(t, v)])),
  }));

  const contexto: PreguntaContexto[] = base.contexto.map((p) => {
    const propias = adaptacion.opcionesContexto?.[p.id]?.map((o) => o.trim()).filter(Boolean) ?? [];
    const fijas = p.opciones.filter((o) => !o.startsWith("["));
    // La opción entre corchetes se reemplaza por la lista del levantamiento; si
    // el levantamiento no la trae, la opción desaparece (no se inventa una).
    const tienePlaceholder = p.opciones.some((o) => o.startsWith("["));
    const opciones = tienePlaceholder ? [...new Set([...propias, ...fijas])] : p.opciones;
    // "Prefiero no indicar" solo tiene sentido si la identificación es por seudónimo.
    const filtradas =
      p.id === "P1" && lev.a12?.identificacion === "correo" ? opciones.filter((o) => o !== "Prefiero no indicar") : opciones;
    return { ...p, opciones: filtradas };
  });

  const cliente = lev.a01?.empresa?.trim() || "tu organización";
  const valoresConCliente = { "[cliente]": cliente, ...v };

  const pub: InstrumentoPublicado = {
    base: { id: base.id, version: base.version },
    profundidad,
    instruccion: rellenar(base.instruccion_visible, valoresConCliente),
    finalidad: finalidadDe(lev),
    identificacion: lev.a12?.identificacion ?? "correo",
    dimensiones: base.dimensiones.map((d) => ({ ...d })),
    niveles: base.niveles.map((n) => ({ ...n })),
    contexto,
    items,
  };

  if (profundidad === "profunda" && base.modulo_profundo) {
    pub.ejercicio = {
      ...base.modulo_profundo,
      consigna_adaptada: rellenar(base.modulo_profundo.consigna, v),
    };
  }
  return pub;
}

function finalidadDe(lev: Levantamiento): string {
  const quien = lev.a12?.destinatarios?.trim() || "el equipo de formación";
  const cliente = lev.a01?.empresa?.trim() || "tu organización";
  return (
    `Este diagnóstico no es una evaluación de desempeño ni tiene nota. Sirve para diseñar el programa de formación de ${cliente}. ` +
    `Tus respuestas individuales solo las verá ${quien}; el informe a ${cliente} es agregado y no incluye nombres.`
  );
}

// ─── Lo que ve el participante ───────────────────────────────────────────────

/** PRNG determinista (mulberry32): el mismo participante ve siempre el mismo orden. */
function aleatorio(semilla: string): () => number {
  let h = 1779033703 ^ semilla.length;
  for (let i = 0; i < semilla.length; i++) {
    h = Math.imul(h ^ semilla.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function barajar<T>(xs: T[], rnd: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * La proyección que viaja al navegador. Construye objetos nuevos campo por
 * campo —no copia y borra— para que una propiedad nueva en el instrumento
 * (otra clave, una rúbrica) no pueda filtrarse por omisión.
 */
export function paraParticipante(pub: InstrumentoPublicado, semilla: string): InstrumentoParticipante {
  const rnd = aleatorio(semilla);
  return {
    instruccion: pub.instruccion,
    finalidad: pub.finalidad,
    identificacion: pub.identificacion,
    contexto: pub.contexto.map((p) => ({
      id: p.id,
      tipo: p.tipo,
      enunciado: p.enunciado,
      opciones: [...p.opciones],
      ...(p.max ? { max: p.max } : {}),
      ...(p.excluyente ? { excluyente: p.excluyente } : {}),
    })),
    items: pub.items.map((i) => ({
      id: i.id,
      enunciado: i.enunciado,
      opciones: barajar(
        Object.entries(i.opciones).map(([letra, texto]) => ({ letra, texto })),
        rnd,
      ),
      no_se: i.no_se,
    })),
    ...(pub.ejercicio ? { ejercicio: { id: pub.ejercicio.id, consigna: pub.ejercicio.consigna_adaptada } } : {}),
  };
}

// ─── Puntaje ─────────────────────────────────────────────────────────────────

function respondida(r: string | string[] | undefined): boolean {
  if (r === undefined || r === null) return false;
  return Array.isArray(r) ? r.length > 0 : r.trim().length > 0;
}

const redondear = (x: number) => Math.round(x * 10) / 10;

/**
 * Puntúa una aplicación.
 *
 * - Cada dimensión: 100 × obtenido / máximo aplicable (los ítems de esa
 *   dimensión que efectivamente se aplicaron).
 * - Total: suma ponderada de dimensiones por `peso`, normalizada a 100.
 * - Omitida no es cero: si falta una respuesta del bloque obligatorio
 *   (contexto + casos), el resultado es `incompleto` y no tiene total.
 *   "No sé" vale 0 y cuenta como respondida.
 * - El ejercicio del módulo profundo NO suma: Nelson pide integrarlo solo con
 *   ponderación explícita, y esa ponderación no está definida.
 */
export function puntuar(pub: InstrumentoPublicado, resp: Respuestas): Resultado {
  const obligatorias = [...pub.contexto.map((p) => p.id), ...pub.items.map((i) => i.id)];
  const faltantes = obligatorias.filter((id) => !respondida(resp[id]));

  const dimensiones: ResultadoDimension[] = pub.dimensiones.map((d) => {
    const items = pub.items.filter((i) => i.dimension === d.id);
    const maximo = items.reduce((s, i) => s + i.puntos, 0);
    const obtenido = items.reduce((s, i) => {
      const r = resp[i.id];
      return s + (typeof r === "string" && r !== NO_SE && r === i.clave ? i.puntos : 0);
    }, 0);
    return {
      id: d.id,
      nombre: d.nombre,
      obtenido,
      maximo,
      pct: maximo > 0 ? redondear((100 * obtenido) / maximo) : 0,
      peso: d.peso,
    };
  });

  const completo = faltantes.length === 0;
  const aplicables = dimensiones.filter((d) => d.maximo > 0);
  const sumaPesos = aplicables.reduce((s, d) => s + d.peso, 0);
  // Se pondera con el porcentaje sin redondear: redondear antes de ponderar
  // hace que 20/30 + 20/30 + 20/20 + 10/20 no dé los 70 puntos que suman.
  const pctExacto = (d: ResultadoDimension) => (d.maximo > 0 ? (100 * d.obtenido) / d.maximo : 0);
  const total = completo && sumaPesos > 0 ? redondear(aplicables.reduce((s, d) => s + d.peso * pctExacto(d), 0) / sumaPesos) : null;

  const alertas = completo
    ? pub.dimensiones
        .filter((d) => d.alerta_independiente)
        .filter((d) => (dimensiones.find((x) => x.id === d.id)?.pct ?? 100) < UMBRALES.alertaSeguridadPct)
        .map((d) => d.id)
    : [];

  return { completo, faltantes, dimensiones, total, nivel: total === null ? null : nivelDe(pub, total), alertas };
}

export function nivelDe(pub: Pick<InstrumentoPublicado, "niveles">, total: number): string {
  // Los cortes son enteros (0–39, 40–69, 70–100) y el total puede tener
  // decimales: 39,5 cae en el nivel cuyo `min` es el mayor que no lo supera.
  const orden = [...pub.niveles].sort((a, b) => a.min - b.min);
  let nivel = orden[0]?.nombre ?? "";
  for (const n of orden) if (total >= n.min) nivel = n.nombre;
  return nivel;
}

// ─── Control de calidad antes de publicar ────────────────────────────────────

export type EstadoChequeo = "ok" | "advertencia" | "bloqueo";

export interface Chequeo {
  id: string;
  titulo: string;
  estado: EstadoChequeo;
  detalle: string[];
}

/**
 * Los chequeos del Anexo B que se pueden verificar sin criterio humano.
 * `bloqueo` impide publicar. `advertencia` exige el visto bueno metodológico
 * (en la demo, un botón que queda en la bitácora).
 */
export function controlCalidad(base: Instrumento, pub: InstrumentoPublicado, adaptacion: Adaptacion): Chequeo[] {
  const out: Chequeo[] = [];

  // 1. Una sola alternativa correcta por ítem, y la clave existe entre las alternativas.
  const malas = pub.items.filter((i) => !(i.clave in i.opciones) || new Set(Object.values(i.opciones)).size !== Object.keys(i.opciones).length);
  out.push({
    id: "una_correcta",
    titulo: "Una sola alternativa correcta por ítem",
    estado: malas.length ? "bloqueo" : "ok",
    detalle: malas.map((i) => `${i.id}: la clave no está entre las alternativas o hay alternativas repetidas`),
  });

  // 2. Núcleo intacto: clave, puntos, dimensión, alternativas, pesos y niveles iguales a la plantilla.
  const cambios = nucleoAlterado(base, pub);
  out.push({
    id: "nucleo",
    titulo: "La clave, los puntos, las dimensiones y los pesos no cambiaron",
    estado: cambios.length ? "bloqueo" : "ok",
    detalle: cambios,
  });

  // 3. Ningún corchete sin resolver en lo que verá el participante.
  const textos: [string, string][] = [
    ["instrucción", pub.instruccion],
    ...pub.items.flatMap((i) => [[i.id, i.enunciado] as [string, string], ...Object.values(i.opciones).map((t) => [i.id, t] as [string, string])]),
    ...pub.contexto.flatMap((p) => p.opciones.map((o) => [p.id, o] as [string, string])),
    ...(pub.ejercicio ? [["ejercicio", pub.ejercicio.consigna_adaptada] as [string, string]] : []),
  ];
  const sueltos = textos.flatMap(([id, t]) => corchetes(t).map((c) => `${id}: ${c}`));
  out.push({
    id: "corchetes",
    titulo: "Ningún campo entre corchetes sin resolver",
    estado: sueltos.length ? "bloqueo" : "ok",
    detalle: [...new Set(sueltos)],
  });

  // 4. Opciones de contexto: ninguna pregunta quedó sin alternativas reales.
  const vacias = pub.contexto.filter((p) => p.opciones.filter((o) => !["Otra", "Ninguna", "Prefiero no indicar", "Aún no tengo una prioridad definida"].includes(o)).length === 0);
  out.push({
    id: "contexto",
    titulo: "Las preguntas de contexto tienen opciones del levantamiento",
    estado: vacias.length ? "advertencia" : "ok",
    detalle: vacias.map((p) => `${p.id}: solo quedan opciones genéricas`),
  });

  // 5. Pista por longitud: la clave no es notoriamente más larga que los distractores.
  const largas = pub.items
    .map((i) => {
      const k = i.opciones[i.clave]?.length ?? 0;
      const otros = Object.entries(i.opciones).filter(([l]) => l !== i.clave).map(([, t]) => t.length);
      const prom = otros.reduce((s, x) => s + x, 0) / Math.max(1, otros.length);
      return { id: i.id, razon: prom ? k / prom : 1 };
    })
    .filter((x) => x.razon > UMBRALES.largoClaveMaximo);
  out.push({
    id: "largo_clave",
    titulo: `La alternativa correcta no es notoriamente más larga (más de ${Math.round((UMBRALES.largoClaveMaximo - 1) * 100)} % sobre el promedio)`,
    estado: largas.length ? "advertencia" : "ok",
    detalle: largas.map((x) => `${x.id}: la clave mide ${Math.round(x.razon * 100)} % del promedio de los distractores`),
  });

  // 6. Escenarios reescritos (más allá de rellenar corchetes): cambio sustantivo posible.
  const reescritos = Object.entries(adaptacion.enunciados ?? {})
    .filter(([, t]) => t?.trim())
    .map(([id]) => id)
    .filter((id) => base.items.some((i) => i.id === id));
  out.push({
    id: "escenarios",
    titulo: "Escenarios contextualizados revisados por el responsable metodológico",
    estado: reescritos.length ? "advertencia" : "ok",
    detalle: reescritos.length ? [`Reescritos: ${reescritos.join(", ")}. Confirmar que evalúan la misma competencia y dificultad.`] : [],
  });

  return out;
}

/** Diferencias de núcleo entre la plantilla y la versión publicada. Vacío = intacto. */
export function nucleoAlterado(base: Instrumento, pub: InstrumentoPublicado): string[] {
  const out: string[] = [];
  if (base.items.length !== pub.items.length) out.push(`Cantidad de ítems: ${base.items.length} → ${pub.items.length}`);
  for (const b of base.items) {
    const p = pub.items.find((x) => x.id === b.id);
    if (!p) {
      out.push(`${b.id}: falta`);
      continue;
    }
    if (p.clave !== b.clave) out.push(`${b.id}: clave ${b.clave} → ${p.clave}`);
    if (p.puntos !== b.puntos) out.push(`${b.id}: puntos ${b.puntos} → ${p.puntos}`);
    if (p.dimension !== b.dimension) out.push(`${b.id}: dimensión ${b.dimension} → ${p.dimension}`);
    if (Object.keys(p.opciones).sort().join() !== Object.keys(b.opciones).sort().join()) out.push(`${b.id}: alternativas distintas`);
  }
  for (const d of base.dimensiones) {
    const p = pub.dimensiones.find((x) => x.id === d.id);
    if (!p || p.peso !== d.peso || p.max !== d.max) out.push(`Dimensión ${d.id}: peso o máximo cambió`);
  }
  if (JSON.stringify(base.niveles) !== JSON.stringify(pub.niveles)) out.push("Cortes de nivel cambiaron");
  return out;
}
