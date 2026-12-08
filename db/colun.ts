// Colún · programa "IA en acción" (oct–dic 2026).
//
// El diagnóstico inicial que respondieron 221 personas, ya puntuado, y la
// configuración del tablero. Son datos personales de trabajadores de un cliente
// (correo, gerencia, cargo y puntajes): se leen solo desde el servidor y detrás
// de la sesión del tablero. El RUT no se carga nunca: la llave entre mediciones
// es el correo en minúsculas.
//
// Las filas las crea `scripts/colun-seed.mjs`, que lee los insumos desde fuera
// del repositorio. La medición de salida (Parte 2) tendrá su propia tabla.

import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * El registro tal como viene del JSON de línea base (sin el correo de
 * confirmación). Los tipos viven en `lib/colun/modelo.ts`.
 */
export const colunParticipantes = pgTable(
  "colun_participantes",
  {
    id: serial("id").primaryKey(),
    /** Id del registro en el insumo (1..221). Sirve para trazar contra el JSON. */
    origenId: smallint("origen_id").notNull(),
    /** Minúsculas y sin espacios: es la llave con la medición de salida. */
    correo: varchar("correo", { length: 254 }).notNull(),
    respondidoEn: timestamp("respondido_en", { withTimezone: true }).notNull(),
    /**
     * Respondió desde el 11-nov, cuando ya podía haber tenido clases. Su línea
     * base puede no ser limpia; el tablero permite excluirlos.
     */
    tardio: boolean("tardio").notNull(),
    gerencia: varchar("gerencia", { length: 120 }).notNull(),
    cargo: varchar("cargo", { length: 200 }),
    total: smallint("total").notNull(),
    nivel: varchar("nivel", { length: 20 }).notNull(),
    datos: jsonb("datos").notNull(),
    /**
     * Texto de los ejercicios 22 a 24, sacado del CSV crudo. Solo para auditar
     * la precorrección: nunca se manda a una vista que no lo necesite.
     */
    ejercicios: jsonb("ejercicios").$type<{ ej22: string; ej23: string; ej24: string }>(),
    cargadoEn: timestamp("cargado_en", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("colun_participantes_correo_idx").on(t.correo),
    index("colun_participantes_gerencia_idx").on(t.gerencia),
  ],
);

/**
 * Valores que el equipo ajusta desde el tablero sin tocar código: umbrales de
 * la matriz de continuidad (propuesta que Nelson debe validar) y el aviso de
 * corrección preliminar.
 */
export const colunConfig = pgTable("colun_config", {
  clave: varchar("clave", { length: 60 }).primaryKey(),
  valor: jsonb("valor").notNull(),
  nota: text("nota"),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Evaluación de salida (Parte 2): una fila por correo. Se crea al ingresar el
 * correo y se completa pregunta a pregunta, para que la persona pueda retomar.
 *
 * `tokenHash` es el SHA-256 del token que guarda el navegador: con él se
 * devuelven las respuestas parciales. Quien entra con el mismo correo desde
 * otro dispositivo puede seguir, pero no ve lo que ya se respondió.
 *
 * El puntaje no se guarda: se calcula al leer, con `lib/colun/salida.ts`, a
 * partir de `respuestas` y `correccion`. Así una corrección nueva no deja
 * totales viejos colgando.
 */
export const colunSalida = pgTable(
  "colun_salida",
  {
    id: serial("id").primaryKey(),
    correo: varchar("correo", { length: 254 }).notNull(),
    /** Id en colun_participantes si el correo existe en la línea base; null = sin pareja. */
    participanteId: integer("participante_id"),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    estado: varchar("estado", { length: 12 }).notNull().default("en_curso"),
    respuestas: jsonb("respuestas").notNull().default({}),
    /** Corrección de los ejercicios 13–15 por el equipo evaluador. */
    correccion: jsonb("correccion"),
    /** Propuesta de puntajes de la IA; el evaluador decide. */
    sugerencia: jsonb("sugerencia"),
    iniciadoEn: timestamp("iniciado_en", { withTimezone: true }).defaultNow().notNull(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow().notNull(),
    completadoEn: timestamp("completado_en", { withTimezone: true }),
  },
  (t) => [uniqueIndex("colun_salida_correo_idx").on(t.correo)],
);

/**
 * Revisión humana de los ejercicios 22–24 de la línea base. Una fila por
 * persona revisada; sin fila = sigue la precorrección IA del insumo. Los
 * criterios reemplazan a los del insumo y el resto se recalcula al leer
 * (`recalcular` en `lib/colun/modelo.ts`).
 */
export const colunRevision = pgTable("colun_revision", {
  participanteId: integer("participante_id").primaryKey(),
  ej22: jsonb("ej22").$type<number[]>().notNull(),
  ej23: jsonb("ej23").$type<number[]>().notNull(),
  ej24: jsonb("ej24").$type<number[]>().notNull(),
  /** revisada · segunda */
  estado: varchar("estado", { length: 12 }).notNull(),
  revisor: varchar("revisor", { length: 120 }).notNull(),
  revisadoEn: timestamp("revisado_en", { withTimezone: true }).defaultNow().notNull(),
  segundoRevisor: varchar("segundo_revisor", { length: 120 }),
  segundaEn: timestamp("segunda_en", { withTimezone: true }),
  nota: text("nota"),
});

/** Bitácora de cambios a la configuración (umbrales de la matriz, aviso preliminar). */
export const colunConfigLog = pgTable("colun_config_log", {
  id: serial("id").primaryKey(),
  clave: varchar("clave", { length: 60 }).notNull(),
  anterior: jsonb("anterior"),
  nuevo: jsonb("nuevo"),
  por: varchar("por", { length: 120 }).notNull(),
  en: timestamp("en", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Clasificación editable de cada tarea declarada (banco de oportunidades). Sin
 * fila = todo "por validar". Una tarea declarada no es un proyecto validado.
 */
export const colunOportunidad = pgTable("colun_oportunidad", {
  participanteId: integer("participante_id").primaryKey(),
  proceso: text("proceso"),
  tipo: varchar("tipo", { length: 60 }),
  impacto: varchar("impacto", { length: 60 }),
  datos: varchar("datos", { length: 60 }),
  factibilidad: varchar("factibilidad", { length: 30 }),
  riesgo: varchar("riesgo", { length: 30 }),
  responsable: varchar("responsable", { length: 120 }),
  estado: varchar("estado", { length: 20 }).notNull().default("idea"),
  actualizadoPor: varchar("actualizado_por", { length: 120 }).notNull(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow().notNull(),
});
