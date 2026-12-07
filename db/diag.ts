// Motor de diagnóstico y adopción (diag_): assessment formativo de preventa en
// marca blanca. Primer tenant: Enovus.
//
// Un instrumento es un dato: vive en `diag_instrumentos.definicion` con sus
// claves, que nunca salen del servidor. Cada publicación congela una copia en
// `diag_aplicaciones.publicado`; las respuestas apuntan a esa copia, no a la
// plantilla, así que cambiar la biblioteca no reescribe resultados pasados.
//
// Segregación: todo cuelga de `tenant_id` (oportunidades → aplicaciones →
// respuestas). Las pantallas filtran siempre por el tenant de la sesión.
//
// `ficticio` marca lo sembrado por `scripts/diag-sembrar.mts`; el borrado de la
// demo (`scripts/diag-limpiar.mjs`) se apoya en esa columna.
//
// Prefijo `diag_`. Se crean con `scripts/diag-setup.mjs` (idempotente), igual
// que gia y pulso: el snapshot de drizzle/meta está desfasado de la base.

import { boolean, index, integer, jsonb, pgTable, serial, smallint, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";
import type { Adaptacion, Instrumento, InstrumentoPublicado, Levantamiento, Respuestas } from "../lib/diagnostico/tipos";
import type { ModuloFormativo, TipoSenal } from "../lib/diagnostico/reglas";

export interface MarcaTenant {
  /** Nombre que se muestra en la interfaz y en los informes. */
  nombre: string;
  colorPrimario: string;
  colorAcento: string;
  colorFondo: string;
  colorTexto: string;
  /** URL o data: URI. Vacío = se muestra el nombre como logotipo. */
  logoUrl: string;
}

export const diagTenants = pgTable(
  "diag_tenants",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 40 }).notNull(),
    nombre: varchar("nombre", { length: 120 }).notNull(),
    marca: jsonb("marca").$type<MarcaTenant>().notNull(),
    activo: boolean("activo").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("diag_tenants_slug_idx").on(t.slug)],
);

/** vendedor | admin | metodologo. En la demo solo hay vendedores. */
export type RolDiag = "vendedor" | "admin" | "metodologo";

export const diagUsuarios = pgTable(
  "diag_usuarios",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id").notNull().references(() => diagTenants.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 254 }).notNull(),
    nombre: varchar("nombre", { length: 120 }).notNull(),
    rol: varchar("rol", { length: 12 }).$type<RolDiag>().notNull().default("vendedor"),
    passwordHash: text("password_hash").notNull(),
    activo: boolean("activo").notNull().default(true),
    ultimoIngreso: timestamp("ultimo_ingreso"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("diag_usuarios_email_idx").on(t.email)],
);

/** Biblioteca. `(slug, version)` es inmutable: una plantilla nueva es una fila nueva. */
export const diagInstrumentos = pgTable(
  "diag_instrumentos",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull(),
    version: varchar("version", { length: 40 }).notNull(),
    dominio: varchar("dominio", { length: 80 }).notNull(),
    definicion: jsonb("definicion").$type<Instrumento>().notNull(),
    vigente: boolean("vigente").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("diag_instrumentos_slug_version_idx").on(t.slug, t.version)],
);

export const ESTADOS_OPORTUNIDAD = [
  "borrador",
  "en_revision",
  "publicado",
  "recopilando",
  "cerrado",
  "informe_generado",
  "propuesta_validada",
] as const;
export type EstadoOportunidad = (typeof ESTADOS_OPORTUNIDAD)[number];

export const diagOportunidades = pgTable(
  "diag_oportunidades",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id").notNull().references(() => diagTenants.id, { onDelete: "cascade" }),
    cliente: varchar("cliente", { length: 160 }).notNull(),
    contacto: varchar("contacto", { length: 160 }).notNull().default(""),
    objetivo: text("objetivo").notNull().default(""),
    dominio: varchar("dominio", { length: 80 }).notNull(),
    estado: varchar("estado", { length: 20 }).$type<EstadoOportunidad>().notNull().default("borrador"),
    levantamiento: jsonb("levantamiento").$type<Levantamiento>().notNull().default({}),
    ficticio: boolean("ficticio").notNull().default(false),
    creadoPor: integer("creado_por"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("diag_oportunidades_tenant_idx").on(t.tenantId)],
);

/**
 * Una versión del instrumento de una oportunidad. `adaptacion` es el borrador
 * editable; `publicado` se escribe una sola vez al publicar y no se vuelve a
 * tocar. Reabrir con cambios = una fila nueva con `version + 1`.
 */
export const diagAplicaciones = pgTable(
  "diag_aplicaciones",
  {
    id: serial("id").primaryKey(),
    oportunidadId: integer("oportunidad_id").notNull().references(() => diagOportunidades.id, { onDelete: "cascade" }),
    version: smallint("version").notNull().default(1),
    instrumentoId: integer("instrumento_id").notNull().references(() => diagInstrumentos.id),
    adaptacion: jsonb("adaptacion").$type<Adaptacion>(),
    /** Visto bueno metodológico de las advertencias del control de calidad. */
    aprobadaEn: timestamp("aprobada_en"),
    aprobadaPor: integer("aprobada_por"),
    publicado: jsonb("publicado").$type<InstrumentoPublicado>(),
    codigo: varchar("codigo", { length: 16 }),
    invitados: integer("invitados").notNull().default(0),
    cierre: varchar("cierre", { length: 10 }),
    publicadaEn: timestamp("publicada_en"),
    cerradaEn: timestamp("cerrada_en"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("diag_aplicaciones_codigo_idx").on(t.codigo),
    uniqueIndex("diag_aplicaciones_version_idx").on(t.oportunidadId, t.version),
  ],
);

export const diagRespuestas = pgTable(
  "diag_respuestas",
  {
    id: serial("id").primaryKey(),
    aplicacionId: integer("aplicacion_id").notNull().references(() => diagAplicaciones.id, { onDelete: "cascade" }),
    /** Vive en el navegador de quien responde. Es su única credencial y la semilla del orden de alternativas. */
    token: varchar("token", { length: 40 }).notNull(),
    /** Correo o seudónimo, según A12. */
    identificador: varchar("identificador", { length: 160 }).notNull(),
    respuestas: jsonb("respuestas").$type<Respuestas>().notNull().default({}),
    completa: boolean("completa").notNull().default(false),
    ficticio: boolean("ficticio").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    completadaEn: timestamp("completada_en"),
  },
  (t) => [
    uniqueIndex("diag_respuestas_token_idx").on(t.token),
    index("diag_respuestas_aplicacion_idx").on(t.aplicacionId),
  ],
);

/** Reglas formativas. `tenant_id` null = regla común a todos los tenants. */
export const diagReglas = pgTable(
  "diag_reglas",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id").references(() => diagTenants.id, { onDelete: "cascade" }),
    codigo: varchar("codigo", { length: 12 }).notNull(),
    orden: smallint("orden").notNull(),
    senal: text("senal").notNull(),
    tipo: varchar("tipo", { length: 30 }).$type<TipoSenal>().notNull(),
    parametros: jsonb("parametros").$type<Record<string, number | string>>().notNull(),
    decision: text("decision").notNull(),
    modulo: jsonb("modulo").$type<ModuloFormativo>().notNull(),
    activa: boolean("activa").notNull().default(true),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("diag_reglas_tenant_codigo_idx").on(t.tenantId, t.codigo)],
);

export interface ContenidoInforme {
  /** Secciones en orden; cada una editable por el vendedor. */
  secciones: { id: string; titulo: string; texto: string }[];
}

/** cliente: agregado, sin nombres. interno: segmentación nominal y programa. */
export const diagInformes = pgTable(
  "diag_informes",
  {
    id: serial("id").primaryKey(),
    oportunidadId: integer("oportunidad_id").notNull().references(() => diagOportunidades.id, { onDelete: "cascade" }),
    aplicacionId: integer("aplicacion_id").notNull().references(() => diagAplicaciones.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 10 }).$type<"cliente" | "interno">().notNull(),
    contenido: jsonb("contenido").$type<ContenidoInforme>().notNull(),
    modelo: varchar("modelo", { length: 60 }),
    editadoEn: timestamp("editado_en"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("diag_informes_aplicacion_tipo_idx").on(t.aplicacionId, t.tipo)],
);

/**
 * Bitácora y medición de uso. Es la base del cobro por uso que se negociará:
 * `aplicacion_publicada`, `respuesta_completa` e `ia` (con tokens y costo).
 * También registra cambios de estado y el visto bueno metodológico.
 */
export const diagEventos = pgTable(
  "diag_eventos",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id").notNull().references(() => diagTenants.id, { onDelete: "cascade" }),
    oportunidadId: integer("oportunidad_id").references(() => diagOportunidades.id, { onDelete: "cascade" }),
    usuarioId: integer("usuario_id"),
    tipo: varchar("tipo", { length: 40 }).notNull(),
    datos: jsonb("datos").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("diag_eventos_oportunidad_idx").on(t.oportunidadId), index("diag_eventos_tenant_tipo_idx").on(t.tenantId, t.tipo)],
);

export type DiagTenant = typeof diagTenants.$inferSelect;
export type DiagUsuario = typeof diagUsuarios.$inferSelect;
export type DiagOportunidad = typeof diagOportunidades.$inferSelect;
export type DiagAplicacion = typeof diagAplicaciones.$inferSelect;
export type DiagRespuesta = typeof diagRespuestas.$inferSelect;
export type DiagRegla = typeof diagReglas.$inferSelect;
export type DiagInforme = typeof diagInformes.$inferSelect;
