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
