// Crea, de forma idempotente, las tablas del motor de diagnóstico (diag_).
//
// Aditivo: solo CREATE IF NOT EXISTS. No siembra nada (eso es
// scripts/diag-sembrar.mts). Por qué un script y no una migración de drizzle:
// el mismo motivo que gia-setup.mjs — el snapshot de drizzle/meta está
// desfasado de la base y `db:generate` arrastraría tablas ajenas.
//
// Hay UNA base: esto crea las tablas en producción. Correrlo ANTES del deploy
// que las necesita.
//
// Uso: node scripts/diag-setup.mjs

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
  CREATE TABLE IF NOT EXISTS diag_tenants (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(40) NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    marca JSONB NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  )`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS diag_tenants_slug_idx ON diag_tenants (slug)`;

await sql`
  CREATE TABLE IF NOT EXISTS diag_usuarios (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES diag_tenants(id) ON DELETE CASCADE,
    email VARCHAR(254) NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    rol VARCHAR(12) NOT NULL DEFAULT 'vendedor',
    password_hash TEXT NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT true,
    ultimo_ingreso TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  )`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS diag_usuarios_email_idx ON diag_usuarios (email)`;

await sql`
  CREATE TABLE IF NOT EXISTS diag_instrumentos (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(80) NOT NULL,
    version VARCHAR(40) NOT NULL,
    dominio VARCHAR(80) NOT NULL,
    definicion JSONB NOT NULL,
    vigente BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  )`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS diag_instrumentos_slug_version_idx ON diag_instrumentos (slug, version)`;

await sql`
  CREATE TABLE IF NOT EXISTS diag_oportunidades (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES diag_tenants(id) ON DELETE CASCADE,
    cliente VARCHAR(160) NOT NULL,
    contacto VARCHAR(160) NOT NULL DEFAULT '',
    objetivo TEXT NOT NULL DEFAULT '',
    dominio VARCHAR(80) NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'borrador',
    levantamiento JSONB NOT NULL DEFAULT '{}'::jsonb,
    ficticio BOOLEAN NOT NULL DEFAULT false,
    creado_por INTEGER,
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP NOT NULL DEFAULT now()
  )`;
await sql`CREATE INDEX IF NOT EXISTS diag_oportunidades_tenant_idx ON diag_oportunidades (tenant_id)`;

await sql`
  CREATE TABLE IF NOT EXISTS diag_aplicaciones (
    id SERIAL PRIMARY KEY,
    oportunidad_id INTEGER NOT NULL REFERENCES diag_oportunidades(id) ON DELETE CASCADE,
    version SMALLINT NOT NULL DEFAULT 1,
    instrumento_id INTEGER NOT NULL REFERENCES diag_instrumentos(id),
    adaptacion JSONB,
    aprobada_en TIMESTAMP,
    aprobada_por INTEGER,
    publicado JSONB,
    codigo VARCHAR(16),
    invitados INTEGER NOT NULL DEFAULT 0,
    cierre VARCHAR(10),
    publicada_en TIMESTAMP,
    cerrada_en TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  )`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS diag_aplicaciones_codigo_idx ON diag_aplicaciones (codigo)`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS diag_aplicaciones_version_idx ON diag_aplicaciones (oportunidad_id, version)`;

await sql`
  CREATE TABLE IF NOT EXISTS diag_respuestas (
    id SERIAL PRIMARY KEY,
    aplicacion_id INTEGER NOT NULL REFERENCES diag_aplicaciones(id) ON DELETE CASCADE,
    token VARCHAR(40) NOT NULL,
    identificador VARCHAR(160) NOT NULL,
    respuestas JSONB NOT NULL DEFAULT '{}'::jsonb,
    completa BOOLEAN NOT NULL DEFAULT false,
    ficticio BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    completada_en TIMESTAMP
  )`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS diag_respuestas_token_idx ON diag_respuestas (token)`;
await sql`CREATE INDEX IF NOT EXISTS diag_respuestas_aplicacion_idx ON diag_respuestas (aplicacion_id)`;

await sql`
  CREATE TABLE IF NOT EXISTS diag_reglas (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES diag_tenants(id) ON DELETE CASCADE,
    codigo VARCHAR(12) NOT NULL,
    orden SMALLINT NOT NULL,
    senal TEXT NOT NULL,
    tipo VARCHAR(30) NOT NULL,
    parametros JSONB NOT NULL,
    decision TEXT NOT NULL,
    modulo JSONB NOT NULL,
    activa BOOLEAN NOT NULL DEFAULT true,
    updated_at TIMESTAMP NOT NULL DEFAULT now()
  )`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS diag_reglas_tenant_codigo_idx ON diag_reglas (tenant_id, codigo)`;

await sql`
  CREATE TABLE IF NOT EXISTS diag_informes (
    id SERIAL PRIMARY KEY,
    oportunidad_id INTEGER NOT NULL REFERENCES diag_oportunidades(id) ON DELETE CASCADE,
    aplicacion_id INTEGER NOT NULL REFERENCES diag_aplicaciones(id) ON DELETE CASCADE,
    tipo VARCHAR(10) NOT NULL,
    contenido JSONB NOT NULL,
    modelo VARCHAR(60),
    editado_en TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  )`;
await sql`CREATE UNIQUE INDEX IF NOT EXISTS diag_informes_aplicacion_tipo_idx ON diag_informes (aplicacion_id, tipo)`;

await sql`
  CREATE TABLE IF NOT EXISTS diag_eventos (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES diag_tenants(id) ON DELETE CASCADE,
    oportunidad_id INTEGER REFERENCES diag_oportunidades(id) ON DELETE CASCADE,
    usuario_id INTEGER,
    tipo VARCHAR(40) NOT NULL,
    datos JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  )`;
await sql`CREATE INDEX IF NOT EXISTS diag_eventos_oportunidad_idx ON diag_eventos (oportunidad_id)`;
await sql`CREATE INDEX IF NOT EXISTS diag_eventos_tenant_tipo_idx ON diag_eventos (tenant_id, tipo)`;

console.log("Tablas diag_ listas: tenants, usuarios, instrumentos, oportunidades, aplicaciones, respuestas, reglas, informes, eventos.");
