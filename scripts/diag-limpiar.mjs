// Borra datos del motor de diagnóstico después de una demo.
//
// Por defecto solo MUESTRA qué hay. Las aplicaciones, respuestas, informes y
// eventos caen con su oportunidad (ON DELETE CASCADE). El tenant, sus
// usuarios, el instrumento y las reglas no se tocan.
//
// Uso:
//   node scripts/diag-limpiar.mjs                  lista oportunidades por tipo
//   node scripts/diag-limpiar.mjs --ficticias      borra las sembradas (ficticio = true)
//   node scripts/diag-limpiar.mjs --en-vivo        borra las creadas en vivo (ficticio = false)
//
// Las "en vivo" pueden tener respuestas de personas reales de la reunión: el
// módulo es `demo` y por eso no se dejan ahí.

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
const filas = await sql`
  SELECT o.id, o.cliente, o.estado, o.ficticio, t.slug,
         (SELECT count(*)::int FROM diag_respuestas r JOIN diag_aplicaciones a ON a.id = r.aplicacion_id WHERE a.oportunidad_id = o.id) AS respuestas
  FROM diag_oportunidades o JOIN diag_tenants t ON t.id = o.tenant_id
  ORDER BY o.id`;

if (!filas.length) {
  console.log("No hay oportunidades.");
  process.exit(0);
}
for (const f of filas) console.log(`#${f.id} · ${f.slug} · ${f.cliente} · ${f.estado} · ${f.respuestas} respuestas · ${f.ficticio ? "FICTICIA" : "en vivo"}`);

const ficticias = process.argv.includes("--ficticias");
const enVivo = process.argv.includes("--en-vivo");
if (!ficticias && !enVivo) {
  console.log("\nAgrega --ficticias o --en-vivo para borrar.");
  process.exit(0);
}
if (ficticias) {
  const r = await sql`DELETE FROM diag_oportunidades WHERE ficticio = true RETURNING id`;
  console.log(`\n${r.length} oportunidades ficticias borradas.`);
}
if (enVivo) {
  const r = await sql`DELETE FROM diag_oportunidades WHERE ficticio = false RETURNING id`;
  console.log(`\n${r.length} oportunidades en vivo borradas.`);
}
