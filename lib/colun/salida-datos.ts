// Colún · evaluación de salida — lecturas y escrituras.
//
// Solo servidor. Lo público (iniciar, guardar, terminar) lo llama
// `app/api/colun/salida/route.ts` sin sesión; lo interno (listar, corregir) lo
// llaman páginas y acciones del tablero, detrás de `requireSession()`.

import { createHash } from "node:crypto";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { colunParticipantes, colunSalida } from "@/db/schema";
import { PREGUNTA_POR_ID, PREGUNTAS, normalizarCorreo, correoValido, validar, type Respuestas } from "./instrumento-salida";
import { criteriosValidos, type Correcciones, type EjercicioId, type SugerenciaIA } from "./salida";

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const tokenValido = (t: unknown): t is string => typeof t === "string" && /^[a-f0-9]{32}$/.test(t);

type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string; status?: number };

export type Inicio =
  /** Primera vez con este correo. */
  | { estado: "nueva" }
  /** Mismo navegador: vuelve con lo que ya respondió. */
  | { estado: "retoma"; respuestas: Respuestas }
  /** Otro navegador: sigue desde donde quedó, sin ver lo ya respondido. */
  | { estado: "otro_dispositivo"; respondidas: string[] }
  | { estado: "completa" };

export async function iniciar(correoCrudo: string, token: string): Promise<Resultado<Inicio>> {
  const correo = normalizarCorreo(correoCrudo);
  if (!correoValido(correo)) return { ok: false, error: "Revisa el correo: no parece válido." };
  const hash = hashToken(token);

  const [base] = await db
    .select({ id: colunParticipantes.id })
    .from(colunParticipantes)
    .where(eq(colunParticipantes.correo, correo))
    .limit(1);

  const creada = await db
    .insert(colunSalida)
    .values({ correo, participanteId: base?.id ?? null, tokenHash: hash, respuestas: { p1: correo } })
    .onConflictDoNothing({ target: colunSalida.correo })
    .returning({ id: colunSalida.id });
  if (creada.length) return { ok: true, valor: { estado: "nueva" } };

  const [fila] = await db.select().from(colunSalida).where(eq(colunSalida.correo, correo)).limit(1);
  if (!fila) return { ok: false, error: "No pudimos registrar tu respuesta. Intenta de nuevo.", status: 500 };
  if (fila.estado === "completa") return { ok: true, valor: { estado: "completa" } };

  const respuestas = (fila.respuestas ?? {}) as Respuestas;
  if (fila.tokenHash === hash) return { ok: true, valor: { estado: "retoma", respuestas } };

  // Otro navegador con el mismo correo: el token nuevo pasa a ser el válido.
  await db
    .update(colunSalida)
    .set({ tokenHash: hash, actualizadoEn: new Date() })
    .where(eq(colunSalida.id, fila.id));
  return { ok: true, valor: { estado: "otro_dispositivo", respondidas: Object.keys(respuestas) } };
}

async function filaPropia(correoCrudo: string, token: string) {
  const correo = normalizarCorreo(correoCrudo);
  const [fila] = await db
    .select({ id: colunSalida.id, estado: colunSalida.estado, respuestas: colunSalida.respuestas })
    .from(colunSalida)
    .where(and(eq(colunSalida.correo, correo), eq(colunSalida.tokenHash, hashToken(token))))
    .limit(1);
  return fila;
}

const SESION_PERDIDA =
  "Tu sesión se abrió en otro dispositivo. Vuelve a ingresar tu correo para continuar desde ahí.";

/** Guarda una o más respuestas. Valida cada una contra el instrumento. */
export async function guardar(correo: string, token: string, entrada: unknown): Promise<Resultado<{ guardadas: number }>> {
  if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) return { ok: false, error: "Solicitud inválida." };
  const limpias: Respuestas = {};
  for (const [id, v] of Object.entries(entrada as Record<string, unknown>)) {
    const p = PREGUNTA_POR_ID.get(id);
    if (!p || p.tipo === "correo") continue;
    const r = validar(p, v);
    if (!r.ok) return { ok: false, error: `Pregunta ${p.n}: ${r.error}` };
    limpias[id] = r.valor;
  }
  const fila = await filaPropia(correo, token);
  if (!fila) return { ok: false, error: SESION_PERDIDA, status: 409 };
  if (fila.estado === "completa") return { ok: false, error: "Esta evaluación ya fue enviada.", status: 409 };
  if (!Object.keys(limpias).length) return { ok: true, valor: { guardadas: 0 } };

  await db
    .update(colunSalida)
    .set({
      respuestas: sql`${colunSalida.respuestas} || ${JSON.stringify(limpias)}::jsonb`,
      actualizadoEn: new Date(),
    })
    .where(eq(colunSalida.id, fila.id));
  return { ok: true, valor: { guardadas: Object.keys(limpias).length } };
}

/** Cierra la evaluación si están todas las obligatorias. */
export async function terminar(correo: string, token: string): Promise<Resultado<{ faltan: number[] }>> {
  const fila = await filaPropia(correo, token);
  if (!fila) return { ok: false, error: SESION_PERDIDA, status: 409 };
  if (fila.estado === "completa") return { ok: true, valor: { faltan: [] } };
  const r = (fila.respuestas ?? {}) as Respuestas;
  const faltan = PREGUNTAS.filter((p) => p.obligatoria && p.tipo !== "correo" && !validar(p, r[p.id]).ok).map((p) => p.n);
  if (faltan.length) return { ok: false, error: `Faltan preguntas obligatorias: ${faltan.join(", ")}.`, status: 422 };
  await db
    .update(colunSalida)
    .set({ estado: "completa", completadoEn: new Date(), actualizadoEn: new Date() })
    .where(eq(colunSalida.id, fila.id));
  return { ok: true, valor: { faltan: [] } };
}

// ── Interno (tablero) ───────────────────────────────────────────────────────

export interface FilaSalida {
  id: number;
  correo: string;
  participanteId: number | null;
  estado: "en_curso" | "completa";
  respuestas: Respuestas;
  correccion: Correcciones | null;
  sugerencia: SugerenciaIA | null;
  iniciadoEn: string;
  actualizadoEn: string;
  completadoEn: string | null;
}

type Bruta = typeof colunSalida.$inferSelect;
const aFila = (f: Bruta): FilaSalida => ({
  id: f.id,
  correo: f.correo,
  participanteId: f.participanteId,
  estado: f.estado as FilaSalida["estado"],
  respuestas: (f.respuestas ?? {}) as Respuestas,
  correccion: (f.correccion ?? null) as Correcciones | null,
  sugerencia: (f.sugerencia ?? null) as SugerenciaIA | null,
  iniciadoEn: f.iniciadoEn.toISOString(),
  actualizadoEn: f.actualizadoEn.toISOString(),
  completadoEn: f.completadoEn?.toISOString() ?? null,
});

export async function listarSalida(): Promise<FilaSalida[]> {
  try {
    const filas = await db.select().from(colunSalida).orderBy(asc(colunSalida.id));
    return filas.map(aFila);
  } catch (err) {
    console.error("[colun] listarSalida — la base no respondió:", err);
    return [];
  }
}

export async function salidaPorId(id: number): Promise<FilaSalida | null> {
  try {
    const [f] = await db.select().from(colunSalida).where(eq(colunSalida.id, id)).limit(1);
    return f ? aFila(f) : null;
  } catch (err) {
    console.error("[colun] salidaPorId — la base no respondió:", err);
    return null;
  }
}

export async function guardarCorreccion(id: number, puntajes: Partial<Record<EjercicioId, unknown>>, por: string) {
  const fila = await salidaPorId(id);
  if (!fila) throw new Error("No existe esa respuesta.");
  const corr: Correcciones = { ...(fila.correccion ?? {}) };
  const en = new Date().toISOString();
  for (const [k, v] of Object.entries(puntajes) as [EjercicioId, unknown][]) {
    if (!criteriosValidos(k, v)) throw new Error(`Puntajes inválidos en ${k}.`);
    corr[k] = { criterios: v, por, en };
  }
  await db.update(colunSalida).set({ correccion: corr }).where(eq(colunSalida.id, id));
}

export async function guardarSugerencia(id: number, s: SugerenciaIA) {
  await db.update(colunSalida).set({ sugerencia: s }).where(eq(colunSalida.id, id));
}

/**
 * Une (o desune, con `participanteId` null) una salida con su línea base. Para
 * correos mal escritos: la llave normal es el correo exacto. Una persona de la
 * línea base no puede quedar unida a dos salidas.
 */
export async function vincularSalida(id: number, participanteId: number | null) {
  if (participanteId !== null) {
    const [base] = await db
      .select({ id: colunParticipantes.id })
      .from(colunParticipantes)
      .where(eq(colunParticipantes.id, participanteId))
      .limit(1);
    if (!base) throw new Error("Esa persona no está en la línea base.");
    const [otra] = await db
      .select({ id: colunSalida.id })
      .from(colunSalida)
      .where(and(eq(colunSalida.participanteId, participanteId), sql`${colunSalida.id} <> ${id}`))
      .limit(1);
    if (otra) throw new Error("Esa persona ya está unida a otra evaluación de salida.");
  }
  await db.update(colunSalida).set({ participanteId }).where(eq(colunSalida.id, id));
}

/** Enviadas con algún ejercicio 13–15 sin corrección humana ni propuesta de la IA. */
export async function sinPropuestaIA(): Promise<FilaSalida[]> {
  const filas = await listarSalida();
  return filas.filter(
    (f) => f.estado === "completa" && EJERCICIOS_IDS.some((e) => !f.correccion?.[e] && !f.sugerencia?.puntajes[e]),
  );
}
const EJERCICIOS_IDS: EjercicioId[] = ["ej13", "ej14", "ej15"];
