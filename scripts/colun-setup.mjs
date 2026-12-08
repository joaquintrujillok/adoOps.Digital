// Crea, de forma idempotente, las tablas de Colún · IA en acción.
//
// Aditivo: solo CREATE ... IF NOT EXISTS e INSERT ... ON CONFLICT DO NOTHING.
// Va por acá y no por `db:migrate` porque el historial de drizzle no conoce las
// tablas de Pulso y GIA (se crearon con sus propios setup): una migración
// generada hoy intentaría crearlas de nuevo. Mismo patrón que pulso-setup.mjs.
//
// Ojo: hay una sola base. Esto crea las tablas en producción.
//
// Uso: node scripts/colun-setup.mjs

import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  const line = env.split("\n").find((l) => l.startsWith("DATABASE_URL="));
  if (!line) throw new Error("DATABASE_URL no encontrada");
  return line.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "");
}

const sql = neon(loadDatabaseUrl());

await sql`
  CREATE TABLE IF NOT EXISTS colun_participantes (
    id SERIAL PRIMARY KEY,
    origen_id SMALLINT NOT NULL,
    correo VARCHAR(254) NOT NULL,
    respondido_en TIMESTAMPTZ NOT NULL,
    tardio BOOLEAN NOT NULL,
    gerencia VARCHAR(120) NOT NULL,
    cargo VARCHAR(200),
    total SMALLINT NOT NULL,
    nivel VARCHAR(20) NOT NULL,
    datos JSONB NOT NULL,
    ejercicios JSONB,
    cargado_en TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS colun_participantes_correo_idx ON colun_participantes (correo)`;
await sql`CREATE INDEX IF NOT EXISTS colun_participantes_gerencia_idx ON colun_participantes (gerencia)`;

await sql`
  CREATE TABLE IF NOT EXISTS colun_config (
    clave VARCHAR(60) PRIMARY KEY,
    valor JSONB NOT NULL,
    nota TEXT,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;

await sql`
  CREATE TABLE IF NOT EXISTS colun_salida (
    id SERIAL PRIMARY KEY,
    correo VARCHAR(254) NOT NULL,
    participante_id INTEGER,
    token_hash VARCHAR(64) NOT NULL,
    estado VARCHAR(12) NOT NULL DEFAULT 'en_curso',
    respuestas JSONB NOT NULL DEFAULT '{}'::jsonb,
    correccion JSONB,
    sugerencia JSONB,
    iniciado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    completado_en TIMESTAMPTZ
  )`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS colun_salida_correo_idx ON colun_salida (correo)`;

await sql`
  CREATE TABLE IF NOT EXISTS colun_revision (
    participante_id INTEGER PRIMARY KEY,
    ej22 JSONB NOT NULL,
    ej23 JSONB NOT NULL,
    ej24 JSONB NOT NULL,
    estado VARCHAR(12) NOT NULL,
    revisor VARCHAR(120) NOT NULL,
    revisado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    segundo_revisor VARCHAR(120),
    segunda_en TIMESTAMPTZ,
    nota TEXT
  )`;

await sql`
  CREATE TABLE IF NOT EXISTS colun_config_log (
    id SERIAL PRIMARY KEY,
    clave VARCHAR(60) NOT NULL,
    anterior JSONB,
    nuevo JSONB,
    por VARCHAR(120) NOT NULL,
    en TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;

await sql`
  CREATE TABLE IF NOT EXISTS colun_oportunidad (
    participante_id INTEGER PRIMARY KEY,
    proceso TEXT,
    tipo VARCHAR(60),
    impacto VARCHAR(60),
    datos VARCHAR(60),
    factibilidad VARCHAR(30),
    riesgo VARCHAR(30),
    responsable VARCHAR(120),
    estado VARCHAR(20) NOT NULL DEFAULT 'idea',
    actualizado_por VARCHAR(120) NOT NULL,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;

// Valores iniciales. ON CONFLICT DO NOTHING: volver a correr el setup no pisa lo
// que el equipo haya ajustado desde el tablero.
await sql`
  INSERT INTO colun_config (clave, valor, nota) VALUES
    ('matriz', ${JSON.stringify({ umbralCompetencia: 60, oportunidad: ["A", "B", "C"] })}::jsonb,
     'Propuesta por validar con Nelson: competencia alta = total >= umbral; oportunidad = pregunta 11 en estas letras.'),
    ('preliminar', 'true'::jsonb,
     'La corrección de los ejercicios 22 a 24 es una precorrección asistida por IA, pendiente de auditoría.')
  ON CONFLICT (clave) DO NOTHING`;

const [{ n }] = await sql`SELECT count(*)::int AS n FROM colun_participantes`;
const [{ s }] = await sql`SELECT count(*)::int AS s FROM colun_salida`;
console.log(`Tablas de Colún listas (participantes, config, salida, revision, config_log, oportunidad). Participantes: ${n}. Respuestas de salida: ${s}.`);
