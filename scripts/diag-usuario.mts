// Crea (o reinicia la clave de) un usuario del panel de diagnóstico.
//
// La clave se genera al azar y NO se imprime: se agrega a
// `.env.diag-usuarios.local` (ignorado por git, patrón .env*.local) para
// entregarla a la persona por un canal privado y luego borrar la línea.
//
// Hay UNA base: esto escribe en producción.
//
// Uso:
//   npx tsx scripts/diag-usuario.mts --email pia@empresa.cl --nombre "Pía" [--tenant enovus] [--rol vendedor|admin|metodologo] [--reiniciar]
//   npx tsx scripts/diag-usuario.mts --listar [--tenant enovus]

import { appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const { db } = await import("../db/index");
const D = await import("../db/diag");
const { hashClave } = await import("../lib/diagnostico/sesion");
const { eq } = await import("drizzle-orm");

function arg(nombre: string): string | undefined {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const bandera = (nombre: string) => process.argv.includes(`--${nombre}`);

const slug = arg("tenant") ?? "enovus";
const [tenant] = await db.select().from(D.diagTenants).where(eq(D.diagTenants.slug, slug));
if (!tenant) {
  console.error(`No existe el tenant "${slug}".`);
  process.exit(1);
}

if (bandera("listar")) {
  const us = await db.select().from(D.diagUsuarios).where(eq(D.diagUsuarios.tenantId, tenant.id));
  for (const u of us) console.log(`#${u.id} · ${u.email} · ${u.nombre} · ${u.rol}`);
  process.exit(0);
}

const email = arg("email")?.trim().toLowerCase();
const nombre = arg("nombre")?.trim();
const ROLES = ["vendedor", "admin", "metodologo"] as const;
const rol = (arg("rol") ?? "vendedor") as (typeof ROLES)[number];
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !nombre) {
  console.error('Faltan --email válido y --nombre "…".');
  process.exit(1);
}
if (!ROLES.includes(rol)) {
  console.error("--rol debe ser vendedor, admin o metodologo.");
  process.exit(1);
}

const clave = randomBytes(9).toString("base64url");
const [ya] = await db.select().from(D.diagUsuarios).where(eq(D.diagUsuarios.email, email));
if (ya) {
  if (ya.tenantId !== tenant.id) {
    console.error(`${email} ya existe en otro tenant. No se toca.`);
    process.exit(1);
  }
  if (!bandera("reiniciar")) {
    console.log(`${email} ya existe (#${ya.id}). Usa --reiniciar para darle una clave nueva.`);
    process.exit(0);
  }
  await db.update(D.diagUsuarios).set({ passwordHash: hashClave(clave), nombre, rol }).where(eq(D.diagUsuarios.id, ya.id));
  console.log(`Clave reiniciada para ${email}.`);
} else {
  const [u] = await db
    .insert(D.diagUsuarios)
    .values({ tenantId: tenant.id, email, nombre, rol, passwordHash: hashClave(clave) })
    .returning();
  console.log(`Usuario #${u.id} creado: ${email} (${rol}) en ${tenant.nombre}.`);
}
appendFileSync(".env.diag-usuarios.local", `${email}=${clave}\n`);
console.log("Clave guardada en .env.diag-usuarios.local (no se imprime).");
process.exit(0);
