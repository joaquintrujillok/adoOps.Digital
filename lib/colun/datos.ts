// Colún · IA en acción — lecturas de la base.
//
// Solo servidor. Las páginas que llaman esto están detrás de la sesión del
// tablero; la ficha y los textos de los ejercicios se piden por separado para
// que la vista general nunca cargue más de lo que muestra.
//
// Tolerantes a fallos, igual que `lib/cafecito/consultas.ts`: si la tabla no
// existe o la base no responde, se registra con la marca `[colun]` y se
// devuelve vacío, para que una sección nueva no tumbe el build de todo el sitio.

import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { colunConfig, colunConfigLog, colunOportunidad, colunParticipantes, colunRevision } from "@/db/schema";
import {
  CAMPOS_OPORTUNIDAD,
  type Clasificacion,
  criteriosEjerciciosValidos,
  desdeInsumo,
  MATRIZ_POR_DEFECTO,
  recalcular,
  type ConfigMatriz,
  type CriteriosEjercicios,
  type EstadoRevision,
  type Participante,
} from "./modelo";

function fallo(donde: string, err: unknown) {
  console.error(`[colun] ${donde} — la base no respondió:`, err);
}

type Fila = typeof colunParticipantes.$inferSelect;

function aParticipante(f: Fila): Participante {
  return desdeInsumo(
    {
      id: f.id,
      origenId: f.origenId,
      correo: f.correo,
      respondidoEn: f.respondidoEn.toISOString(),
      tardio: f.tardio,
    },
    f.datos as Record<string, unknown>,
  );
}

export type FilaRevision = typeof colunRevision.$inferSelect;

async function revisiones(): Promise<Map<number, FilaRevision>> {
  try {
    const filas = await db.select().from(colunRevision);
    return new Map(filas.map((f) => [f.participanteId, f]));
  } catch (err) {
    fallo("revisiones", err);
    return new Map();
  }
}

/** La revisión humana, si existe, reemplaza a la precorrección IA y se recalcula. */
function conRevision(p: Participante, r: FilaRevision | undefined): Participante {
  if (!r) return p;
  const c = { ej22: r.ej22, ej23: r.ej23, ej24: r.ej24 };
  if (!criteriosEjerciciosValidos(c)) return p;
  return { ...recalcular(p, c), revision: r.estado as EstadoRevision };
}

export async function listarParticipantes(): Promise<Participante[]> {
  const rev = await revisiones();
  try {
    const filas = await db
      .select({
        id: colunParticipantes.id,
        origenId: colunParticipantes.origenId,
        correo: colunParticipantes.correo,
        respondidoEn: colunParticipantes.respondidoEn,
        tardio: colunParticipantes.tardio,
        datos: colunParticipantes.datos,
      })
      .from(colunParticipantes)
      .orderBy(asc(colunParticipantes.origenId));
    return filas.map((f) => conRevision(aParticipante(f as Fila), rev.get(f.id)));
  } catch (err) {
    fallo("listarParticipantes", err);
    return [];
  }
}

export async function participante(id: number) {
  try {
    const [f] = await db.select().from(colunParticipantes).where(eq(colunParticipantes.id, id)).limit(1);
    if (!f) return null;
    const [r] = await db.select().from(colunRevision).where(eq(colunRevision.participanteId, id)).limit(1);
    const original = aParticipante(f);
    return { p: conRevision(original, r), original, revision: r ?? null, ejercicios: f.ejercicios ?? null };
  } catch (err) {
    fallo("participante", err);
    return null;
  }
}

export interface ConfigColun {
  matriz: ConfigMatriz;
  /** La corrección de 22–24 es precorrección IA sin auditar. */
  preliminar: boolean;
}

export async function leerConfig(): Promise<ConfigColun> {
  const base: ConfigColun = { matriz: MATRIZ_POR_DEFECTO, preliminar: true };
  try {
    const filas = await db.select().from(colunConfig);
    for (const f of filas) {
      if (f.clave === "matriz") base.matriz = { ...MATRIZ_POR_DEFECTO, ...(f.valor as Partial<ConfigMatriz>) };
      if (f.clave === "preliminar") base.preliminar = f.valor !== false;
    }
  } catch (err) {
    fallo("leerConfig", err);
  }
  return base;
}

/** Guarda un ajuste y deja constancia de quién lo cambió, desde qué y hacia qué. */
export async function guardarConfig(clave: "matriz" | "preliminar", valor: unknown, por: string) {
  const [antes] = await db.select({ valor: colunConfig.valor }).from(colunConfig).where(eq(colunConfig.clave, clave)).limit(1);
  await db
    .insert(colunConfig)
    .values({ clave, valor })
    .onConflictDoUpdate({ target: colunConfig.clave, set: { valor, actualizadoEn: new Date() } });
  await db.insert(colunConfigLog).values({ clave, anterior: antes?.valor ?? null, nuevo: valor, por });
}

export type CambioConfig = typeof colunConfigLog.$inferSelect;

export async function cambiosConfig(limite = 10): Promise<CambioConfig[]> {
  try {
    return await db.select().from(colunConfigLog).orderBy(desc(colunConfigLog.en)).limit(limite);
  } catch (err) {
    fallo("cambiosConfig", err);
    return [];
  }
}

/**
 * Guarda la revisión de los ejercicios 22–24 de una persona. La primera vez
 * queda "revisada"; si otra persona la vuelve a guardar, "segunda" (con
 * segunda revisión). Quien ya revisó puede corregir lo suyo sin cambiar estado.
 */
export async function guardarRevision(id: number, c: CriteriosEjercicios, por: string, nota: string | null) {
  if (!criteriosEjerciciosValidos(c)) throw new Error("Puntajes fuera de la rúbrica (0, 2, 3 o 5 por criterio).");
  const [antes] = await db.select().from(colunRevision).where(eq(colunRevision.participanteId, id)).limit(1);
  const ahora = new Date();
  if (!antes) {
    await db.insert(colunRevision).values({ participanteId: id, ...c, estado: "revisada", revisor: por, revisadoEn: ahora, nota });
    return;
  }
  // Cualquiera distinto del primer revisor cuenta como segunda revisión.
  const esSegundo = antes.revisor !== por;
  await db
    .update(colunRevision)
    .set({
      ...c,
      nota,
      ...(esSegundo
        ? { estado: "segunda", segundoRevisor: por, segundaEn: ahora }
        : { revisadoEn: ahora }),
    })
    .where(eq(colunRevision.participanteId, id));
}

export async function avanceRevision(): Promise<{ revisadas: number; segunda: number }> {
  const rev = await revisiones();
  const xs = [...rev.values()];
  return { revisadas: xs.length, segunda: xs.filter((r) => r.estado === "segunda").length };
}

// ── Portafolio de oportunidades ─────────────────────────────────────────────

export async function clasificaciones(): Promise<Map<number, Clasificacion>> {
  try {
    const filas = await db.select().from(colunOportunidad);
    return new Map(
      filas.map((f) => [
        f.participanteId,
        {
          proceso: f.proceso,
          tipo: f.tipo,
          impacto: f.impacto,
          datos: f.datos,
          factibilidad: f.factibilidad,
          riesgo: f.riesgo,
          responsable: f.responsable,
          estado: f.estado === "por_validar" ? null : f.estado,
          actualizadoPor: f.actualizadoPor,
          actualizadoEn: f.actualizadoEn.toISOString(),
        },
      ]),
    );
  } catch (err) {
    fallo("clasificaciones", err);
    return new Map();
  }
}

/** Guarda la clasificación de una tarea. Valores fuera de las listas se descartan (quedan por validar). */
export async function guardarClasificacion(id: number, entrada: Record<string, string>, por: string) {
  const elegido = (c: (typeof CAMPOS_OPORTUNIDAD)[number]) =>
    (c.opciones as readonly string[]).includes(entrada[c.id] ?? "") ? entrada[c.id] : null;
  const texto = (k: string, max: number) => (entrada[k] ?? "").trim().slice(0, max) || null;
  const v = Object.fromEntries(CAMPOS_OPORTUNIDAD.map((c) => [c.id, elegido(c)])) as Record<string, string | null>;
  const fila = {
    proceso: texto("proceso", 300),
    responsable: texto("responsable", 120),
    tipo: v.tipo,
    impacto: v.impacto,
    datos: v.datos,
    factibilidad: v.factibilidad,
    riesgo: v.riesgo,
    estado: v.estado ?? "por_validar",
    actualizadoPor: por,
    actualizadoEn: new Date(),
  };
  await db
    .insert(colunOportunidad)
    .values({ participanteId: id, ...fila })
    .onConflictDoUpdate({ target: colunOportunidad.participanteId, set: fila });
}
