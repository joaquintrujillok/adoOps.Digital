"use server";

// Acciones del formulario público (/d/CODIGO). Sin sesión: la credencial es
// el token que vive en el navegador de quien responde.
//
// Nada de lo que devuelven estas funciones lleva claves, puntos, dimensiones
// ni el resultado: el participante no recibe su puntaje (principio 5). Lo que
// viaja al navegador es siempre `paraParticipante()`, construido campo a campo.

import { and, eq, sql } from "drizzle-orm";
import { randomBytes } from "crypto";
import { db } from "@/db";
import { diagAplicaciones, diagOportunidades, diagRespuestas } from "@/db/diag";
import { estaAbierta, porCodigo, registrarEvento } from "./datos";
import { paraParticipante, puntuar } from "./motor";
import { NO_SE, type InstrumentoParticipante, type Respuestas } from "./tipos";

type Sesion = { ok: true; token: string; instrumento: InstrumentoParticipante; respuestas: Respuestas } | { ok: false; error: string };

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function iniciar(codigo: string, identificadorCrudo: string): Promise<Sesion> {
  const f = await porCodigo(codigo);
  if (!f) return { ok: false, error: "Este enlace no existe." };
  if (!estaAbierta(f.app)) return { ok: false, error: "Este diagnóstico ya cerró." };
  const pub = f.app.publicado!;
  const identificador = identificadorCrudo.trim().slice(0, 160);
  if (pub.identificacion === "correo") {
    if (!CORREO.test(identificador)) return { ok: false, error: "Escribe un correo válido." };
  } else if (identificador.length < 2) {
    return { ok: false, error: "Escribe un seudónimo de al menos 2 caracteres." };
  }
  const clave = pub.identificacion === "correo" ? identificador.toLowerCase() : identificador;

  // Una persona, una respuesta: si ya empezó, retoma; si terminó, no repite.
  const [ya] = await db
    .select()
    .from(diagRespuestas)
    .where(and(eq(diagRespuestas.aplicacionId, f.app.id), sql`lower(${diagRespuestas.identificador}) = ${clave.toLowerCase()}`))
    .limit(1);
  if (ya?.completa) return { ok: false, error: "Ya respondiste este diagnóstico. ¡Gracias!" };
  if (ya) return { ok: true, token: ya.token, instrumento: paraParticipante(pub, ya.token), respuestas: ya.respuestas };

  const token = randomBytes(18).toString("base64url");
  await db.insert(diagRespuestas).values({ aplicacionId: f.app.id, token, identificador: clave });
  if (f.op.estado === "publicado") {
    await db.update(diagOportunidades).set({ estado: "recopilando", updatedAt: new Date() }).where(eq(diagOportunidades.id, f.op.id));
    await registrarEvento({ tenantId: f.tenant.id, oportunidadId: f.op.id, tipo: "estado", datos: { estado: "recopilando" } });
  }
  return { ok: true, token, instrumento: paraParticipante(pub, token), respuestas: {} };
}

async function porToken(token: string) {
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(token)) return null;
  const [fila] = await db
    .select({ r: diagRespuestas, app: diagAplicaciones, op: diagOportunidades })
    .from(diagRespuestas)
    .innerJoin(diagAplicaciones, eq(diagAplicaciones.id, diagRespuestas.aplicacionId))
    .innerJoin(diagOportunidades, eq(diagOportunidades.id, diagAplicaciones.oportunidadId))
    .where(eq(diagRespuestas.token, token))
    .limit(1);
  return fila?.app.publicado ? fila : null;
}

export async function reanudar(codigo: string, token: string): Promise<Sesion> {
  const f = await porToken(token);
  if (!f || f.app.codigo !== codigo.toUpperCase()) return { ok: false, error: "" };
  if (f.r.completa) return { ok: false, error: "Ya respondiste este diagnóstico. ¡Gracias!" };
  if (!estaAbierta(f.app)) return { ok: false, error: "Este diagnóstico ya cerró." };
  return { ok: true, token, instrumento: paraParticipante(f.app.publicado!, token), respuestas: f.r.respuestas };
}

/** Guarda una respuesta. Valida que la pregunta exista y que el valor sea una opción real. */
export async function responder(token: string, id: string, valor: string | string[]): Promise<{ ok: boolean }> {
  const f = await porToken(token);
  if (!f || f.r.completa || !estaAbierta(f.app)) return { ok: false };
  const pub = f.app.publicado!;
  const ctx = pub.contexto.find((p) => p.id === id);
  const item = pub.items.find((i) => i.id === id);
  let limpio: string | string[];
  if (ctx) {
    const vals = (Array.isArray(valor) ? valor : [valor]).filter((v) => ctx.opciones.includes(v));
    if (!vals.length) return { ok: false };
    limpio = ctx.tipo === "seleccion_multiple" ? vals.slice(0, ctx.max ?? vals.length) : vals[0];
  } else if (item) {
    if (typeof valor !== "string" || !(valor in item.opciones || (valor === NO_SE && item.no_se))) return { ok: false };
    limpio = valor;
  } else if (pub.ejercicio && id === pub.ejercicio.id) {
    limpio = String(valor).slice(0, 4000);
  } else {
    return { ok: false };
  }
  await db
    .update(diagRespuestas)
    .set({ respuestas: sql`${diagRespuestas.respuestas} || ${JSON.stringify({ [id]: limpio })}::jsonb` })
    .where(eq(diagRespuestas.id, f.r.id));
  return { ok: true };
}

export async function finalizar(token: string): Promise<{ ok: boolean; faltan?: string[] }> {
  const f = await porToken(token);
  if (!f || !estaAbierta(f.app)) return { ok: false };
  if (f.r.completa) return { ok: true };
  const res = puntuar(f.app.publicado!, f.r.respuestas);
  if (!res.completo) return { ok: false, faltan: res.faltantes };
  await db.update(diagRespuestas).set({ completa: true, completadaEn: new Date() }).where(eq(diagRespuestas.id, f.r.id));
  await registrarEvento({ tenantId: f.op.tenantId, oportunidadId: f.op.id, tipo: "respuesta_completa", datos: { aplicacion: f.app.id } });
  return { ok: true };
}
