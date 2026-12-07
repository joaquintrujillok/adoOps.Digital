// Acceso a datos del motor de diagnóstico. Solo servidor.
//
// Regla de segregación: toda función que devuelve datos de una oportunidad
// recibe el `tenantId` de la sesión y filtra por él. No hay una función que
// lea una oportunidad "por id" a secas: así una URL con el id de otro tenant
// devuelve null en vez de sus datos.

import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  diagAplicaciones,
  diagEventos,
  diagInformes,
  diagInstrumentos,
  diagOportunidades,
  diagReglas,
  diagRespuestas,
  diagTenants,
  type DiagAplicacion,
  type DiagOportunidad,
  type MarcaTenant,
} from "@/db/diag";
import { agregar, type Agregado, type Participante } from "./agregados";
import { puntuar } from "./motor";
import { evaluarReglas, proponer, type Activacion, type Propuesta, type Regla } from "./reglas";
import type { InstrumentoPublicado } from "./tipos";

export const MARCA_POR_DEFECTO: MarcaTenant = {
  nombre: "Diagnóstico",
  colorPrimario: "#1f3a5f",
  colorAcento: "#e07a2f",
  colorFondo: "#f6f7f9",
  colorTexto: "#1b2430",
  logoUrl: "",
};

export async function tenant(id: number) {
  const [t] = await db.select().from(diagTenants).where(eq(diagTenants.id, id)).limit(1);
  return t ?? null;
}

export async function oportunidades(tenantId: number) {
  const ops = await db
    .select()
    .from(diagOportunidades)
    .where(eq(diagOportunidades.tenantId, tenantId))
    .orderBy(desc(diagOportunidades.updatedAt));
  if (!ops.length) return [];
  const apps = await db.select().from(diagAplicaciones).where(inArray(diagAplicaciones.oportunidadId, ops.map((o) => o.id)));
  const conteos = apps.length
    ? await db
        .select({
          aplicacionId: diagRespuestas.aplicacionId,
          iniciados: sql<number>`count(*)::int`,
          completos: sql<number>`count(*) filter (where ${diagRespuestas.completa})::int`,
        })
        .from(diagRespuestas)
        .where(inArray(diagRespuestas.aplicacionId, apps.map((a) => a.id)))
        .groupBy(diagRespuestas.aplicacionId)
    : [];
  return ops.map((o) => {
    const app = apps.filter((a) => a.oportunidadId === o.id).sort((a, b) => b.version - a.version)[0] ?? null;
    const c = conteos.find((x) => x.aplicacionId === app?.id);
    return { ...o, aplicacion: app, iniciados: c?.iniciados ?? 0, completos: c?.completos ?? 0 };
  });
}

export async function oportunidad(tenantId: number, id: number): Promise<DiagOportunidad | null> {
  if (!Number.isFinite(id)) return null;
  const [o] = await db
    .select()
    .from(diagOportunidades)
    .where(and(eq(diagOportunidades.id, id), eq(diagOportunidades.tenantId, tenantId)))
    .limit(1);
  return o ?? null;
}

export async function aplicacionActual(oportunidadId: number): Promise<DiagAplicacion | null> {
  const [a] = await db
    .select()
    .from(diagAplicaciones)
    .where(eq(diagAplicaciones.oportunidadId, oportunidadId))
    .orderBy(desc(diagAplicaciones.version))
    .limit(1);
  return a ?? null;
}

export async function instrumento(id: number) {
  const [i] = await db.select().from(diagInstrumentos).where(eq(diagInstrumentos.id, id)).limit(1);
  return i ?? null;
}

export async function instrumentoVigente(dominio: string) {
  const [i] = await db
    .select()
    .from(diagInstrumentos)
    .where(and(eq(diagInstrumentos.dominio, dominio), eq(diagInstrumentos.vigente, true)))
    .orderBy(desc(diagInstrumentos.createdAt))
    .limit(1);
  return i ?? null;
}

export async function respuestas(aplicacionId: number) {
  return db.select().from(diagRespuestas).where(eq(diagRespuestas.aplicacionId, aplicacionId)).orderBy(asc(diagRespuestas.id));
}

export function puntuarTodas(pub: InstrumentoPublicado, filas: Awaited<ReturnType<typeof respuestas>>): Participante[] {
  return filas.map((r) => ({
    id: r.id,
    identificador: r.identificador,
    respuestas: r.respuestas,
    resultado: puntuar(pub, r.respuestas),
    ficticio: r.ficticio,
  }));
}

export async function reglas(tenantId: number): Promise<(Regla & { id: number })[]> {
  const filas = await db
    .select()
    .from(diagReglas)
    .where(or(eq(diagReglas.tenantId, tenantId), isNull(diagReglas.tenantId)))
    .orderBy(asc(diagReglas.orden));
  // Una regla propia del tenant reemplaza a la común con el mismo código.
  const porCodigo = new Map<string, (typeof filas)[number]>();
  for (const f of filas) if (!porCodigo.has(f.codigo) || f.tenantId !== null) porCodigo.set(f.codigo, f);
  return [...porCodigo.values()].map((f) => ({
    id: f.id,
    codigo: f.codigo,
    orden: f.orden,
    senal: f.senal,
    tipo: f.tipo,
    parametros: f.parametros,
    decision: f.decision,
    modulo: f.modulo,
    activa: f.activa,
  }));
}

export interface Analisis {
  oportunidad: DiagOportunidad;
  aplicacion: DiagAplicacion & { publicado: InstrumentoPublicado };
  participantes: Participante[];
  agregado: Agregado;
  activaciones: Activacion[];
  propuesta: Propuesta;
}

/** Todo lo que necesitan resultados, propuesta, informe y PDF. `null` si no hay versión publicada. */
export async function analisis(tenantId: number, oportunidadId: number): Promise<Analisis | null> {
  const op = await oportunidad(tenantId, oportunidadId);
  if (!op) return null;
  const app = await aplicacionActual(op.id);
  if (!app?.publicado) return null;
  const pub = app.publicado;
  const participantes = puntuarTodas(pub, await respuestas(app.id));
  const agregado = agregar(pub, participantes, app.invitados);
  const activaciones = evaluarReglas(agregado, await reglas(tenantId));
  return {
    oportunidad: op,
    aplicacion: { ...app, publicado: pub },
    participantes,
    agregado,
    activaciones,
    propuesta: proponer(agregado, activaciones, op.levantamiento),
  };
}

export async function informes(aplicacionId: number) {
  return db.select().from(diagInformes).where(eq(diagInformes.aplicacionId, aplicacionId));
}

export async function eventos(tenantId: number, oportunidadId: number) {
  return db
    .select()
    .from(diagEventos)
    .where(and(eq(diagEventos.tenantId, tenantId), eq(diagEventos.oportunidadId, oportunidadId)))
    .orderBy(desc(diagEventos.createdAt))
    .limit(60);
}

export async function registrarEvento(e: {
  tenantId: number;
  oportunidadId?: number | null;
  usuarioId?: number | null;
  tipo: string;
  datos?: Record<string, unknown>;
}) {
  await db.insert(diagEventos).values({
    tenantId: e.tenantId,
    oportunidadId: e.oportunidadId ?? null,
    usuarioId: e.usuarioId ?? null,
    tipo: e.tipo,
    datos: e.datos ?? {},
  });
}

/** Abierta = no se cerró a mano y no pasó la fecha de cierre (que incluye el día completo, hora de Chile). */
export function estaAbierta(app: { cerradaEn: Date | null; cierre: string | null }): boolean {
  if (app.cerradaEn) return false;
  if (app.cierre && Date.now() > new Date(`${app.cierre}T23:59:59-03:00`).getTime()) return false;
  return true;
}

/** Para el formulario público: la aplicación por su código, con su tenant y su marca. */
export async function porCodigo(codigo: string) {
  if (!/^[A-Za-z0-9]{4,16}$/.test(codigo)) return null;
  const [fila] = await db
    .select({ app: diagAplicaciones, op: diagOportunidades, tenant: diagTenants })
    .from(diagAplicaciones)
    .innerJoin(diagOportunidades, eq(diagOportunidades.id, diagAplicaciones.oportunidadId))
    .innerJoin(diagTenants, eq(diagTenants.id, diagOportunidades.tenantId))
    .where(eq(diagAplicaciones.codigo, codigo.toUpperCase()))
    .limit(1);
  if (!fila?.app.publicado) return null;
  return fila;
}
