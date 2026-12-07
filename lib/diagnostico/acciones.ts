"use server";

// Acciones del panel del vendedor. Cada una vuelve a leer la sesión y filtra
// por su tenant: una acción de servidor es un endpoint público y no puede
// confiar en que la página que la llamó ya verificó algo.

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomBytes } from "crypto";
import { db } from "@/db";
import {
  diagAplicaciones,
  diagInformes,
  diagOportunidades,
  diagReglas,
  diagUsuarios,
  type EstadoOportunidad,
} from "@/db/diag";
import { analisis, aplicacionActual, instrumento, instrumentoVigente, oportunidad, registrarEvento } from "./datos";
import { adaptar, cifras, redactar } from "./ia";
import { aplicarAdaptacion, controlCalidad } from "./motor";
import type { ModuloFormativo } from "./reglas";
import { cerrarSesion, crearSesion, sesionRequerida, verificarClave } from "./sesion";
import type { Adaptacion, Levantamiento } from "./tipos";

const RAIZ = "/diagnostico";

// ─── Sesión ──────────────────────────────────────────────────────────────────

export async function ingresar(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const clave = String(form.get("clave") ?? "");
  const desde = String(form.get("from") ?? "");
  if (!email || !clave) return { error: "Ingresa correo y contraseña" };
  const [u] = await db.select().from(diagUsuarios).where(eq(diagUsuarios.email, email)).limit(1);
  if (!u || !u.activo || !verificarClave(clave, u.passwordHash)) return { error: "Correo o contraseña incorrectos" };
  await db.update(diagUsuarios).set({ ultimoIngreso: new Date() }).where(eq(diagUsuarios.id, u.id));
  await crearSesion({ userId: u.id, tenantId: u.tenantId, nombre: u.nombre, email: u.email, rol: u.rol });
  redirect(desde.startsWith(RAIZ) && !desde.startsWith(`${RAIZ}/login`) ? desde : RAIZ);
}

export async function salir() {
  await cerrarSesion();
  redirect(`${RAIZ}/login`);
}

// ─── Oportunidades ───────────────────────────────────────────────────────────

async function cambiarEstado(tenantId: number, opId: number, estado: EstadoOportunidad, usuarioId: number) {
  await db
    .update(diagOportunidades)
    .set({ estado, updatedAt: new Date() })
    .where(and(eq(diagOportunidades.id, opId), eq(diagOportunidades.tenantId, tenantId)));
  await registrarEvento({ tenantId, oportunidadId: opId, usuarioId, tipo: "estado", datos: { estado } });
}

export async function crearOportunidad(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const s = await sesionRequerida();
  const cliente = String(form.get("cliente") ?? "").trim();
  const contacto = String(form.get("contacto") ?? "").trim();
  const objetivo = String(form.get("objetivo") ?? "").trim();
  const dominio = String(form.get("dominio") ?? "IA generativa");
  if (!cliente) return { error: "Falta el cliente" };
  if (dominio !== "IA generativa") return { error: "Por ahora solo está habilitado IA generativa" };
  const [op] = await db
    .insert(diagOportunidades)
    .values({
      tenantId: s.tenantId,
      cliente,
      contacto,
      objetivo,
      dominio,
      creadoPor: s.userId,
      levantamiento: {
        a01: { empresa: cliente, contacto, iniciativa: "", industria: "" },
        a02: { objetivo, resultados: [] },
        a03: { tematica: dominio },
      },
    })
    .returning();
  await registrarEvento({ tenantId: s.tenantId, oportunidadId: op.id, usuarioId: s.userId, tipo: "oportunidad_creada" });
  redirect(`${RAIZ}/${op.id}/levantamiento`);
}

// ─── Levantamiento (Anexo A) ─────────────────────────────────────────────────

const lista = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/\n|;/)
    .map((x) => x.trim())
    .filter(Boolean);
const numero = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").trim());
  return String(v ?? "").trim() && Number.isFinite(n) ? n : null;
};

export type ResultadoLevantamiento = { error?: string; faltan?: string[] };

export async function guardarLevantamiento(opId: number, _prev: ResultadoLevantamiento, f: FormData): Promise<ResultadoLevantamiento> {
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, opId);
  if (!op) return { error: "Oportunidad no encontrada" };
  const app = await aplicacionActual(op.id);
  if (app?.publicado) return { error: "El instrumento ya está publicado: para cambiar el levantamiento, reabre con cambios." };

  const noDef = (k: string) => f.get(`${k}_nodef`) === "on";
  const lev: Levantamiento = {
    a01: { empresa: String(f.get("a01_empresa") ?? "").trim(), contacto: String(f.get("a01_contacto") ?? "").trim(), iniciativa: String(f.get("a01_iniciativa") ?? "").trim(), industria: String(f.get("a01_industria") ?? "").trim() },
    a02: { objetivo: String(f.get("a02_objetivo") ?? "").trim(), resultados: lista(f.get("a02_resultados")).slice(0, 3) },
    a03: { tematica: String(f.get("a03_tematica") ?? "IA generativa") },
    a04: { roles: lista(f.get("a04_roles")), cantidad: numero(f.get("a04_cantidad")), grupos: String(f.get("a04_grupos") ?? "").trim() },
    a05: noDef("a05") ? null : { tareas: lista(f.get("a05_tareas")).slice(0, 3) },
    a06: noDef("a06") ? null : { herramientas: [...f.getAll("a06_herramientas").map(String), ...lista(f.get("a06_otras"))].filter(Boolean), accesos: String(f.get("a06_accesos") ?? "").trim() },
    a07: noDef("a07") ? null : { experiencia: String(f.get("a07_experiencia") ?? "") },
    a08: { competencias: f.getAll("a08_competencias").map(String).slice(0, 3), otra: String(f.get("a08_otra") ?? "").trim() },
    a09: noDef("a09") ? null : { riesgos: f.getAll("a09_riesgos").map(String), detalle: String(f.get("a09_detalle") ?? "").trim() },
    a10: {
      horas: numero(f.get("a10_horas")),
      modalidad: String(f.get("a10_modalidad") ?? ""),
      fechas: String(f.get("a10_fechas") ?? "").trim(),
      dispositivos: String(f.get("a10_dispositivos") ?? "").trim(),
      tamanoGrupo: numero(f.get("a10_tamano")),
    },
    a11: { profundidad: (String(f.get("a11_profundidad") ?? "estandar") as "estandar" | "profunda") },
    a12: {
      cierre: String(f.get("a12_cierre") ?? ""),
      identificacion: f.get("a12_identificacion") === "seudonimo" ? "seudonimo" : "correo",
      grupos: String(f.get("a12_grupos") ?? "").trim(),
      destinatarios: String(f.get("a12_destinatarios") ?? "").trim(),
    },
  };
  // A05–A07 y A09 marcados sin contenido cuentan como "no definido".
  if (lev.a05 && !lev.a05.tareas.length) lev.a05 = null;
  if (lev.a06 && !lev.a06.herramientas.length) lev.a06 = null;
  if (lev.a07 && !lev.a07.experiencia) lev.a07 = null;
  if (lev.a09 && !lev.a09.riesgos.length && !lev.a09.detalle) lev.a09 = null;

  const faltan: string[] = [];
  if (!lev.a01?.empresa || !lev.a01.industria) faltan.push("A01 cliente e industria");
  if (!lev.a02?.objetivo) faltan.push("A02 objetivo");
  if (!lev.a03?.tematica) faltan.push("A03 temática");
  if (!lev.a04?.roles.length || !lev.a04.cantidad) faltan.push("A04 roles y cantidad estimada");
  if (!lev.a08?.competencias.length && !lev.a08?.otra) faltan.push("A08 competencias a priorizar");
  if (!lev.a10?.horas || !lev.a10.modalidad) faltan.push("A10 horas y modalidad");
  if (!lev.a11?.profundidad) faltan.push("A11 profundidad");
  if (!lev.a12?.cierre || !lev.a12.destinatarios) faltan.push("A12 fecha de cierre y destinatarios");

  await db
    .update(diagOportunidades)
    .set({ levantamiento: lev, cliente: lev.a01?.empresa || op.cliente, contacto: lev.a01?.contacto ?? op.contacto, objetivo: lev.a02?.objetivo ?? op.objetivo, updatedAt: new Date() })
    .where(and(eq(diagOportunidades.id, op.id), eq(diagOportunidades.tenantId, s.tenantId)));
  await registrarEvento({ tenantId: s.tenantId, oportunidadId: op.id, usuarioId: s.userId, tipo: "levantamiento_guardado", datos: { faltan } });
  revalidatePath(`${RAIZ}/${op.id}`, "layout");
  if (faltan.length) return { faltan };
  redirect(`${RAIZ}/${op.id}/instrumento`);
}

// ─── Instrumento ─────────────────────────────────────────────────────────────

/** Genera (o regenera) la propuesta de adaptación con IA para el borrador actual. */
export async function configurarInstrumento(opId: number) {
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, opId);
  if (!op) return;
  const actual = await aplicacionActual(op.id);
  if (actual?.publicado) return;
  const inst = actual ? await instrumento(actual.instrumentoId) : await instrumentoVigente(op.dominio);
  if (!inst) throw new Error(`No hay instrumento vigente para ${op.dominio}`);

  const { adaptacion, uso, error } = await adaptar(inst.definicion, op.levantamiento);
  if (actual) {
    await db.update(diagAplicaciones).set({ adaptacion, aprobadaEn: null, aprobadaPor: null }).where(eq(diagAplicaciones.id, actual.id));
  } else {
    await db.insert(diagAplicaciones).values({ oportunidadId: op.id, version: 1, instrumentoId: inst.id, adaptacion });
  }
  await registrarEvento({
    tenantId: s.tenantId,
    oportunidadId: op.id,
    usuarioId: s.userId,
    tipo: "ia",
    datos: { para: "configuracion", ...(uso ?? {}), error: error ?? null },
  });
  if (op.estado !== "borrador") await cambiarEstado(s.tenantId, op.id, "borrador", s.userId);
  revalidatePath(`${RAIZ}/${op.id}`, "layout");
}

/** Guarda lo que editó el vendedor: valores de corchetes y enunciados. Nunca claves ni pesos. */
export async function guardarAdaptacion(opId: number, form: FormData) {
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, opId);
  const app = op ? await aplicacionActual(op.id) : null;
  if (!op || !app || app.publicado || !app.adaptacion) return;
  const prev = app.adaptacion;
  const valores: Record<string, string> = { ...prev.valores };
  const enunciados: Record<string, string> = { ...prev.enunciados };
  const origen: Adaptacion["origen"] = { ...prev.origen };
  for (const [k, v] of form.entries()) {
    if (k.startsWith("v:")) valores[k.slice(2)] = String(v).trim();
    if (k.startsWith("e:")) {
      const id = k.slice(2);
      const nuevo = String(v).trim();
      if (nuevo !== (prev.enunciados[id] ?? "")) origen[id] = nuevo ? "vendedor" : "plantilla";
      if (nuevo) enunciados[id] = nuevo;
      else delete enunciados[id];
    }
    if (k.startsWith("o:")) {
      const id = k.slice(2);
      prev.opcionesContexto[id] = lista(v);
    }
  }
  await db
    .update(diagAplicaciones)
    .set({ adaptacion: { valores, enunciados, opcionesContexto: prev.opcionesContexto, origen }, aprobadaEn: null, aprobadaPor: null })
    .where(eq(diagAplicaciones.id, app.id));
  await registrarEvento({ tenantId: s.tenantId, oportunidadId: op.id, usuarioId: s.userId, tipo: "adaptacion_editada" });
  if (op.estado === "en_revision") await cambiarEstado(s.tenantId, op.id, "borrador", s.userId);
  revalidatePath(`${RAIZ}/${op.id}/instrumento`);
}

async function verificarPublicable(tenantId: number, opId: number) {
  const op = await oportunidad(tenantId, opId);
  const app = op ? await aplicacionActual(op.id) : null;
  if (!op || !app?.adaptacion || app.publicado) return null;
  const inst = await instrumento(app.instrumentoId);
  if (!inst) return null;
  const prof = op.levantamiento.a11?.profundidad ?? "estandar";
  const pub = aplicarAdaptacion(inst.definicion, app.adaptacion, op.levantamiento, prof);
  const qc = controlCalidad(inst.definicion, pub, app.adaptacion);
  return { op, app, pub, qc };
}

export async function enviarARevision(opId: number) {
  const s = await sesionRequerida();
  const v = await verificarPublicable(s.tenantId, opId);
  if (!v) return;
  await cambiarEstado(s.tenantId, v.op.id, "en_revision", s.userId);
  revalidatePath(`${RAIZ}/${v.op.id}`, "layout");
}

/**
 * Visto bueno metodológico. En la demo lo da el mismo vendedor con un botón,
 * y queda en la bitácora con qué advertencias aprobó. El rol real de
 * responsable metodológico es fase siguiente.
 */
export async function aprobarMetodologia(opId: number) {
  const s = await sesionRequerida();
  const v = await verificarPublicable(s.tenantId, opId);
  if (!v) return;
  if (v.qc.some((c) => c.estado === "bloqueo")) return;
  await db.update(diagAplicaciones).set({ aprobadaEn: new Date(), aprobadaPor: s.userId }).where(eq(diagAplicaciones.id, v.app.id));
  await registrarEvento({
    tenantId: s.tenantId,
    oportunidadId: v.op.id,
    usuarioId: s.userId,
    tipo: "visto_bueno_metodologico",
    datos: { advertencias: v.qc.filter((c) => c.estado === "advertencia").map((c) => c.id), nota: "Demo: aprobado por el mismo usuario." },
  });
  revalidatePath(`${RAIZ}/${v.op.id}`, "layout");
}

export async function publicar(opId: number, form: FormData) {
  const s = await sesionRequerida();
  const v = await verificarPublicable(s.tenantId, opId);
  if (!v) return;
  if (v.qc.some((c) => c.estado === "bloqueo")) return;
  if (v.qc.some((c) => c.estado === "advertencia") && !v.app.aprobadaEn) return;
  const invitados = Math.max(0, Number(form.get("invitados") ?? 0) || v.op.levantamiento.a04?.cantidad || 0);
  const cierre = String(form.get("cierre") ?? v.op.levantamiento.a12?.cierre ?? "");
  const codigo = randomBytes(4).toString("hex").toUpperCase().slice(0, 6);
  await db
    .update(diagAplicaciones)
    .set({ publicado: v.pub, codigo, invitados, cierre, publicadaEn: new Date() })
    .where(eq(diagAplicaciones.id, v.app.id));
  await registrarEvento({ tenantId: s.tenantId, oportunidadId: v.op.id, usuarioId: s.userId, tipo: "aplicacion_publicada", datos: { codigo, version: v.app.version, invitados } });
  await cambiarEstado(s.tenantId, v.op.id, "publicado", s.userId);
  revalidatePath(`${RAIZ}/${v.op.id}`, "layout");
  redirect(`${RAIZ}/${v.op.id}/aplicacion`);
}

/** Reabrir con cambios: versión nueva con la misma adaptación. Las respuestas de la anterior quedan con la anterior. */
export async function reabrir(opId: number) {
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, opId);
  const app = op ? await aplicacionActual(op.id) : null;
  if (!op || !app?.publicado) return;
  if (!app.cerradaEn) await db.update(diagAplicaciones).set({ cerradaEn: new Date() }).where(eq(diagAplicaciones.id, app.id));
  await db.insert(diagAplicaciones).values({ oportunidadId: op.id, version: app.version + 1, instrumentoId: app.instrumentoId, adaptacion: app.adaptacion });
  await registrarEvento({ tenantId: s.tenantId, oportunidadId: op.id, usuarioId: s.userId, tipo: "reabierta", datos: { desde: app.version, nueva: app.version + 1 } });
  await cambiarEstado(s.tenantId, op.id, "borrador", s.userId);
  revalidatePath(`${RAIZ}/${op.id}`, "layout");
  redirect(`${RAIZ}/${op.id}/instrumento`);
}

export async function cerrarAplicacion(opId: number) {
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, opId);
  const app = op ? await aplicacionActual(op.id) : null;
  if (!op || !app?.publicado || app.cerradaEn) return;
  await db.update(diagAplicaciones).set({ cerradaEn: new Date() }).where(eq(diagAplicaciones.id, app.id));
  await registrarEvento({ tenantId: s.tenantId, oportunidadId: op.id, usuarioId: s.userId, tipo: "aplicacion_cerrada" });
  await cambiarEstado(s.tenantId, op.id, "cerrado", s.userId);
  revalidatePath(`${RAIZ}/${op.id}`, "layout");
  redirect(`${RAIZ}/${op.id}/resultados`);
}

// ─── Informe y propuesta ─────────────────────────────────────────────────────

export async function generarInforme(opId: number) {
  const s = await sesionRequerida();
  const a = await analisis(s.tenantId, opId);
  if (!a) return;
  const c = cifras(a.oportunidad.levantamiento, a.agregado, a.activaciones, a.propuesta, a.aplicacion.publicado);
  const { secciones, uso, modelo, error } = await redactar(c);
  for (const tipo of ["cliente", "interno"] as const) {
    const contenido = { secciones: secciones[tipo] };
    const [ya] = await db
      .select()
      .from(diagInformes)
      .where(and(eq(diagInformes.aplicacionId, a.aplicacion.id), eq(diagInformes.tipo, tipo)));
    if (ya) await db.update(diagInformes).set({ contenido, modelo, editadoEn: null, createdAt: new Date() }).where(eq(diagInformes.id, ya.id));
    else await db.insert(diagInformes).values({ oportunidadId: a.oportunidad.id, aplicacionId: a.aplicacion.id, tipo, contenido, modelo });
  }
  await registrarEvento({ tenantId: s.tenantId, oportunidadId: opId, usuarioId: s.userId, tipo: "ia", datos: { para: "informe", ...(uso ?? {}), error: error ?? null } });
  if (["publicado", "recopilando", "cerrado"].includes(a.oportunidad.estado)) await cambiarEstado(s.tenantId, opId, "informe_generado", s.userId);
  revalidatePath(`${RAIZ}/${opId}`, "layout");
}

export async function guardarInforme(opId: number, form: FormData) {
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, opId);
  const app = op ? await aplicacionActual(op.id) : null;
  if (!op || !app) return;
  const tipo = form.get("tipo") === "interno" ? "interno" : "cliente";
  const [inf] = await db.select().from(diagInformes).where(and(eq(diagInformes.aplicacionId, app.id), eq(diagInformes.tipo, tipo)));
  if (!inf) return;
  const secciones = inf.contenido.secciones.map((sec) => ({ ...sec, texto: String(form.get(`s:${sec.id}`) ?? sec.texto) }));
  await db.update(diagInformes).set({ contenido: { secciones }, editadoEn: new Date() }).where(eq(diagInformes.id, inf.id));
  await registrarEvento({ tenantId: s.tenantId, oportunidadId: op.id, usuarioId: s.userId, tipo: "informe_editado", datos: { tipo } });
  revalidatePath(`${RAIZ}/${op.id}/propuesta`);
}

export async function validarPropuesta(opId: number) {
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, opId);
  if (!op || op.estado !== "informe_generado") return;
  await cambiarEstado(s.tenantId, op.id, "propuesta_validada", s.userId);
  revalidatePath(`${RAIZ}/${op.id}`, "layout");
}

// ─── Reglas ──────────────────────────────────────────────────────────────────

export async function guardarRegla(id: number, form: FormData) {
  const s = await sesionRequerida();
  const [r] = await db.select().from(diagReglas).where(and(eq(diagReglas.id, id), eq(diagReglas.tenantId, s.tenantId)));
  if (!r) return;
  const parametros: Record<string, number | string> = { ...r.parametros };
  for (const k of Object.keys(parametros)) {
    const v = form.get(`p:${k}`);
    if (v === null) continue;
    parametros[k] = typeof parametros[k] === "number" ? Number(v) || 0 : String(v);
  }
  const modulo: ModuloFormativo = {
    nombre: String(form.get("modulo_nombre") ?? r.modulo.nombre).trim(),
    horas: Number(form.get("modulo_horas") ?? r.modulo.horas) || 0,
    objetivos: lista(form.get("modulo_objetivos")),
    actividades: lista(form.get("modulo_actividades")),
    evidencia: String(form.get("modulo_evidencia") ?? r.modulo.evidencia).trim(),
  };
  await db
    .update(diagReglas)
    .set({
      senal: String(form.get("senal") ?? r.senal).trim(),
      decision: String(form.get("decision") ?? r.decision).trim(),
      parametros,
      modulo,
      activa: form.get("activa") === "on",
      updatedAt: new Date(),
    })
    .where(eq(diagReglas.id, r.id));
  await registrarEvento({ tenantId: s.tenantId, usuarioId: s.userId, tipo: "regla_editada", datos: { codigo: r.codigo } });
  revalidatePath(`${RAIZ}/reglas`);
}
