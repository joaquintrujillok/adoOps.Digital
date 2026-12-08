// Siembra el motor de diagnóstico para la demo de Enovus.
//
//   1. Tenant `enovus` con marca PROVISORIA (Joaquín pasa logo y colores).
//   2. Un usuario vendedor. Si no existe, se crea con una clave al azar que se
//      imprime UNA vez y se guarda en .env.local como DIAG_DEMO_CLAVE.
//   3. El instrumento estándar de Nelson, leído desde _insumos/ (fuera del
//      repo: el repositorio es público y el instrumento trae sus claves).
//   4. Las seis reglas formativas por defecto (lib/diagnostico/reglas.ts).
//   5. Una oportunidad FICTICIA ya cerrada: "Comercial Andes Sur" (empresa
//      inventada), 52 invitados, 40 respuestas con niveles dispersos y una
//      brecha clara de validación y seguridad. Todo con ficticio = true.
//
// Idempotente: tenant, usuario, instrumento y reglas se reutilizan; la
// oportunidad ficticia se borra y se vuelve a crear.
//
// Hay UNA base: esto escribe en producción. Para borrar: scripts/diag-limpiar.mjs
//
// Uso:
//   npx tsx scripts/diag-sembrar.mts --instrumento /ruta/a/_insumos/enovus/instrumento_ia_base.json [--email vendedor@enovus.demo]

import { appendFileSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const { db } = await import("../db/index");
const D = await import("../db/diag");
const { aplicarAdaptacion, puntuar } = await import("../lib/diagnostico/motor");
const { adaptacionDeterminista } = await import("../lib/diagnostico/ia");
const { REGLAS_POR_DEFECTO } = await import("../lib/diagnostico/reglas");
const { hashClave } = await import("../lib/diagnostico/sesion");
const { and, eq } = await import("drizzle-orm");
import type { Instrumento, Levantamiento, Respuestas } from "../lib/diagnostico/tipos";

function arg(nombre: string): string | undefined {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const rutaInstrumento = arg("instrumento");
if (!rutaInstrumento) {
  console.error("Falta --instrumento /ruta/a/instrumento_ia_base.json");
  process.exit(1);
}
const email = (arg("email") ?? "vendedor@enovus.demo").toLowerCase();

// ─── 1. Tenant ───────────────────────────────────────────────────────────────

// Azul y tipografía tomados de enovus.com (Elementor: --e-global-color-primary
// #1E00FF, Montserrat). El naranja de acento es nuestro, por confirmar.
const MARCA = {
  nombre: "Enovus",
  colorPrimario: "#1E00FF",
  colorAcento: "#E8590C",
  colorFondo: "#F5F5F8",
  colorTexto: "#141414",
  logoUrl: "",
};
let [tenant] = await db.select().from(D.diagTenants).where(eq(D.diagTenants.slug, "enovus"));
if (!tenant) [tenant] = await db.insert(D.diagTenants).values({ slug: "enovus", nombre: "Enovus", marca: MARCA }).returning();
console.log(`Tenant enovus #${tenant.id}`);

// ─── 2. Usuario ──────────────────────────────────────────────────────────────

let [usuario] = await db.select().from(D.diagUsuarios).where(eq(D.diagUsuarios.email, email));
if (!usuario) {
  const clave = randomBytes(9).toString("base64url");
  [usuario] = await db
    .insert(D.diagUsuarios)
    .values({ tenantId: tenant.id, email, nombre: "Vendedor Enovus", rol: "vendedor", passwordHash: hashClave(clave) })
    .returning();
  appendFileSync(".env.local", `\nDIAG_DEMO_EMAIL=${email}\nDIAG_DEMO_CLAVE=${clave}\n`);
  console.log(`Usuario ${email} creado. Clave guardada en .env.local (DIAG_DEMO_CLAVE).`);
} else {
  console.log(`Usuario ${email} ya existía (#${usuario.id}).`);
}

// ─── 3. Instrumento ──────────────────────────────────────────────────────────

const crudo = JSON.parse(readFileSync(rutaInstrumento, "utf8")) as Instrumento;
// El JSON de Nelson trae `max` por dimensión pero no `peso`. En la versión
// estándar coinciden (30/30/20/20, Anexo B), y se hace explícito acá para que
// el motor nunca tenga que suponerlo.
const definicion: Instrumento = {
  ...crudo,
  dimensiones: crudo.dimensiones.map((d) => ({ ...d, peso: d.peso ?? d.max })),
};
let [inst] = await db
  .select()
  .from(D.diagInstrumentos)
  .where(and(eq(D.diagInstrumentos.slug, definicion.id), eq(D.diagInstrumentos.version, definicion.version)));
if (!inst) {
  [inst] = await db
    .insert(D.diagInstrumentos)
    .values({ slug: definicion.id, version: definicion.version, dominio: definicion.dominio, definicion })
    .returning();
  console.log(`Instrumento ${definicion.id} v${definicion.version} sembrado (#${inst.id}).`);
} else {
  console.log(`Instrumento ${definicion.id} v${definicion.version} ya existía (#${inst.id}); no se modifica.`);
}

// ─── 4. Reglas ───────────────────────────────────────────────────────────────

for (const r of REGLAS_POR_DEFECTO) {
  const [ya] = await db.select().from(D.diagReglas).where(and(eq(D.diagReglas.tenantId, tenant.id), eq(D.diagReglas.codigo, r.codigo)));
  if (!ya) await db.insert(D.diagReglas).values({ tenantId: tenant.id, ...r });
}
console.log("Reglas formativas listas.");

// ─── 5. Oportunidad ficticia ─────────────────────────────────────────────────

await db.delete(D.diagOportunidades).where(and(eq(D.diagOportunidades.tenantId, tenant.id), eq(D.diagOportunidades.ficticio, true)));

const lev: Levantamiento = {
  a01: { empresa: "Comercial Andes Sur", contacto: "Gerencia de Personas (ficticio)", iniciativa: "IA en la gestión comercial", industria: "Distribución mayorista" },
  a02: { objetivo: "Que los equipos comerciales y de operaciones usen IA generativa de forma segura en sus tareas diarias.", resultados: ["Reducir tiempo de preparación de propuestas", "Uso seguro de datos de clientes", "Criterio para validar resultados"] },
  a03: { tematica: "IA generativa" },
  a04: { roles: ["Ventas", "Operaciones", "Administración y finanzas", "Atención a clientes"], cantidad: 52, grupos: "Dos sedes: Santiago y Concepción" },
  a05: { tareas: ["la propuesta comercial para un cliente", "el reporte semanal de ventas por zona", "la respuesta a reclamos de clientes"] },
  a06: { herramientas: ["Microsoft Copilot", "ChatGPT"], accesos: "Copilot con licencia corporativa; ChatGPT solo cuentas personales" },
  a07: { experiencia: "Heterogénea" },
  a08: { competencias: ["Aplicación a tareas", "Evaluación crítica de resultados", "Seguridad y uso responsable"], otra: "" },
  a09: { riesgos: ["Información sensible", "Uso externo"], detalle: "Datos de clientes y precios no pueden salir de herramientas corporativas" },
  a10: { horas: 12, modalidad: "Híbrida", fechas: "Marzo a abril de 2027", dispositivos: "Notebook corporativo", tamanoGrupo: 25 },
  a11: { profundidad: "estandar" },
  a12: { cierre: "2026-12-04", identificacion: "correo", grupos: "Por área", destinatarios: "el equipo de Enovus a cargo del programa" },
};

const adaptacion = adaptacionDeterminista(definicion, lev);
Object.assign(adaptacion.valores, {
  "[tarea]": "la propuesta comercial para un cliente",
  "[tarea recurrente]": "el reporte semanal de ventas por zona",
  "[tarea prioritaria]": "la respuesta a reclamos de clientes",
  "[herramienta]": "Copilot",
  "[proceso]": "la preparación de propuestas comerciales",
  "[caso]": "la proyección de ventas del trimestre",
  "[dato sensible]": "la lista de precios y los datos de contacto de clientes",
  "[decisión relevante]": "el descuento que se ofrece a un cliente",
});
const publicado = aplicarAdaptacion(definicion, adaptacion, lev, "estandar");

const [op] = await db
  .insert(D.diagOportunidades)
  .values({
    tenantId: tenant.id,
    cliente: "Comercial Andes Sur",
    contacto: "Gerencia de Personas (ficticio)",
    objetivo: lev.a02!.objetivo,
    dominio: "IA generativa",
    estado: "cerrado",
    levantamiento: lev,
    ficticio: true,
    creadoPor: usuario.id,
  })
  .returning();
const [app] = await db
  .insert(D.diagAplicaciones)
  .values({
    oportunidadId: op.id,
    version: 1,
    instrumentoId: inst.id,
    adaptacion,
    aprobadaEn: new Date("2026-11-20T15:00:00Z"),
    aprobadaPor: usuario.id,
    publicado,
    codigo: "DEMO" + randomBytes(3).toString("hex").toUpperCase(),
    invitados: 52,
    cierre: "2026-12-04",
    publicadaEn: new Date("2026-11-20T15:05:00Z"),
    cerradaEn: new Date("2026-12-04T23:00:00Z"),
  })
  .returning();

// Respuestas: PRNG con semilla fija para que la demo sea siempre la misma.
let s = 20261210;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const elegir = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];

// Probabilidad de acertar por dimensión según el perfil. La brecha del grupo
// está en evaluación crítica y seguridad, incluso en los perfiles altos.
const PERFILES = [
  { n: 13, nombre: "bajo", p: { comprension_instrucciones: 0.45, aplicacion: 0.3, evaluacion_critica: 0.2, seguridad: 0.25 }, autonomia: [1, 1, 2, 2, 0, 3, 3] },
  { n: 17, nombre: "medio", p: { comprension_instrucciones: 0.7, aplicacion: 0.5, evaluacion_critica: 0.35, seguridad: 0.55 }, autonomia: [2, 2, 3, 3, 4] },
  { n: 10, nombre: "alto", p: { comprension_instrucciones: 0.95, aplicacion: 0.9, evaluacion_critica: 0.7, seguridad: 0.75 }, autonomia: [3, 4, 4] },
];
const AUT = ["No la utilizo", "Necesito apoyo desde el inicio", "Puedo hacer tareas simples", "Puedo adaptar instrucciones y revisar resultados", "Puedo diseñar soluciones reutilizables"];
const FREC = ["Nunca", "Ocasionalmente", "Semanalmente", "Varios días por semana", "Diariamente"];
const ctx = Object.fromEntries(publicado.contexto.map((p) => [p.id, p]));

let k = 0;
const filas = [];
for (const perfil of PERFILES) {
  for (let i = 0; i < perfil.n; i++) {
    k++;
    const aut = elegir(perfil.autonomia);
    const resp: Respuestas = {
      P1: elegir(lev.a04!.roles),
      P2: FREC[Math.min(4, Math.max(0, aut + Math.floor(rnd() * 3) - 1))],
      P3: aut === 0 ? ["Ninguna"] : ctx.P3.opciones.filter((o) => !["Otra", "Ninguna"].includes(o) && rnd() < 0.6).slice(0, 2),
      P4: AUT[aut],
      P5: ctx.P5.opciones.filter((o) => o !== "Aún no tengo una prioridad definida" && rnd() < 0.35).slice(0, 3),
    };
    if (!(resp.P3 as string[]).length) resp.P3 = [ctx.P3.opciones[0]];
    if (!(resp.P5 as string[]).length) resp.P5 = ["Uso responsable"];
    for (const it of publicado.items) {
      const p = perfil.p[it.dimension as keyof typeof perfil.p];
      const u = rnd();
      if (u < p) resp[it.id] = it.clave;
      else if (u < p + (1 - p) * 0.25) resp[it.id] = "NS";
      else resp[it.id] = elegir(Object.keys(it.opciones).filter((l) => l !== it.clave));
    }
    filas.push({
      aplicacionId: app.id,
      token: `ficticio-${app.id}-${k}-${randomBytes(4).toString("hex")}`,
      identificador: `persona${String(k).padStart(2, "0")}@andessur.example`,
      respuestas: resp,
      completa: true,
      ficticio: true,
      createdAt: new Date(Date.UTC(2026, 10, 21 + (k % 12), 12 + (k % 8))),
      completadaEn: new Date(Date.UTC(2026, 10, 21 + (k % 12), 12 + (k % 8), 14)),
    });
  }
}
// Dos que empezaron y no terminaron: se ven como "iniciados" y no cuentan.
for (let j = 0; j < 2; j++) {
  filas.push({
    aplicacionId: app.id,
    token: `ficticio-${app.id}-inc-${j}-${randomBytes(4).toString("hex")}`,
    identificador: `persona${41 + j}@andessur.example`,
    respuestas: { P1: "Ventas", P2: "Ocasionalmente" } as Respuestas,
    completa: false,
    ficticio: true,
    createdAt: new Date(Date.UTC(2026, 11, 2, 10)),
    completadaEn: null,
  });
}
await db.insert(D.diagRespuestas).values(filas);

for (const [tipo, datos, fecha] of [
  ["oportunidad_creada", {}, "2026-11-18T13:00:00Z"],
  ["levantamiento_guardado", {}, "2026-11-18T13:20:00Z"],
  ["visto_bueno_metodologico", { advertencias: ["largo_clave"] }, "2026-11-20T15:00:00Z"],
  ["aplicacion_publicada", { codigo: app.codigo, version: 1 }, "2026-11-20T15:05:00Z"],
  ["aplicacion_cerrada", {}, "2026-12-04T23:00:00Z"],
] as const) {
  await db.insert(D.diagEventos).values({ tenantId: tenant.id, oportunidadId: op.id, usuarioId: usuario.id, tipo, datos: { ...datos, ficticio: true }, createdAt: new Date(fecha) });
}

const res = filas.filter((f) => f.completa).map((f) => puntuar(publicado, f.respuestas));
const porNivel = res.reduce<Record<string, number>>((m, r) => ((m[r.nivel ?? "-"] = (m[r.nivel ?? "-"] ?? 0) + 1), m), {});
console.log(`Oportunidad ficticia #${op.id} · código ${app.codigo} · ${res.length} completas · niveles ${JSON.stringify(porNivel)} · con alerta de seguridad ${res.filter((r) => r.alertas.length).length}`);
process.exit(0);
