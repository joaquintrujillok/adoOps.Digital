// Carga la línea base de Colún desde los insumos, que viven FUERA del repo.
//
// Lee:
//   - colun_linea_base.json  → fuente de verdad (221 personas ya puntuadas)
//   - el CSV crudo de Google Forms (opcional) → solo el texto de los ejercicios
//     22 a 24, para auditar la precorrección. Del CSV no se toma nada más: trae
//     RUT, y el RUT no entra a la base.
//
// Idempotente: la llave es el correo en minúsculas. Volver a correrlo actualiza.
// Ojo: hay una sola base. Esto escribe en producción.
//
// Uso:
//   node scripts/colun-seed.mjs <carpeta-insumos> [csv-crudo]
//   node scripts/colun-seed.mjs ../adoOps.Digital/_insumos/colun "/ruta/Instrumento ... COLUN.csv"
//   --dry  valida y muestra conteos sin escribir

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { neon } from "@neondatabase/serverless";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const dry = process.argv.includes("--dry");
const carpeta = resolve(args[0] ?? "_insumos/colun");
const csvRuta = args[1] ? resolve(args[1]) : null;

const jsonRuta = join(carpeta, "colun_linea_base.json");
if (!existsSync(jsonRuta)) {
  console.error(`No encuentro ${jsonRuta}. Pasa la carpeta de insumos como primer argumento.`);
  process.exit(1);
}

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  const line = env.split("\n").find((l) => l.startsWith("DATABASE_URL="));
  if (!line) throw new Error("DATABASE_URL no encontrada");
  return line.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "");
}

export const normalizarCorreo = (c) => String(c ?? "").trim().toLowerCase().replace(/\s+/g, "");

/** "2026/11/03 10:01:54 a.m. GMT-3" → Date. Falla fuerte si el formato cambia. */
function parsearFecha(s) {
  const m = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{1,2}):(\d{2}):(\d{2}) ([ap])\.m\. GMT([+-]\d{1,2})$/.exec(s.trim());
  if (!m) throw new Error(`Fecha con formato inesperado: ${s}`);
  let h = Number(m[4]) % 12;
  if (m[7] === "p") h += 12;
  const off = Number(m[8]);
  const sign = off < 0 ? "-" : "+";
  const iso = `${m[1]}-${m[2]}-${m[3]}T${String(h).padStart(2, "0")}:${m[5]}:${m[6]}${sign}${String(Math.abs(off)).padStart(2, "0")}:00`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error(`Fecha inválida: ${s}`);
  return d;
}

/** CSV RFC 4180 mínimo: comillas, comas y saltos de línea dentro de campos. */
function parsearCsv(texto) {
  const filas = [];
  let fila = [];
  let campo = "";
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"') {
        if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false;
      } else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") { fila.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(campo); filas.push(fila); fila = []; campo = "";
    } else campo += c;
  }
  if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

// 11-nov-2026 00:00 en Chile (GMT-3): desde ahí la línea base puede no ser limpia.
const CORTE_TARDIO = new Date("2026-11-11T00:00:00-03:00");

const insumo = JSON.parse(readFileSync(jsonRuta, "utf8"));
const participantes = insumo.participantes;
if (!Array.isArray(participantes) || participantes.length === 0) throw new Error("JSON sin participantes");

// Ejercicios desde el CSV, por correo de inicio de sesión (columna "Nombre de usuario").
const ejercicios = new Map();
if (csvRuta) {
  const filas = parsearCsv(readFileSync(csvRuta, "utf8").replace(/^﻿/, ""));
  const h = filas[0];
  const col = (prefijo) => {
    const i = h.findIndex((x) => x.startsWith(prefijo) && !/\[(Puntuación|Comentarios)\]/.test(x));
    if (i < 0) throw new Error(`Columna "${prefijo}" no está en el CSV`);
    return i;
  };
  const iCorreo = h.indexOf("Nombre de usuario");
  if (iCorreo < 0) throw new Error('Columna "Nombre de usuario" no está en el CSV');
  const [i22, i23, i24] = [col("22."), col("23."), col("24.")];
  for (const f of filas.slice(1)) {
    if (f.length < h.length) continue;
    ejercicios.set(normalizarCorreo(f[iCorreo]), { ej22: f[i22].trim(), ej23: f[i23].trim(), ej24: f[i24].trim() });
  }
}

const filas = participantes.map((p) => {
  const correo = normalizarCorreo(p.correo);
  const fecha = parsearFecha(p.fecha);
  // Lo que no viaja en `datos`: la llave va en su columna y el correo de
  // confirmación no se usa en ninguna vista.
  const { correo: _c, correo_confirmado: _cc, ...datos } = p;
  return {
    origenId: p.id,
    correo,
    fecha,
    tardio: fecha >= CORTE_TARDIO,
    gerencia: p.gerencia,
    cargo: p.cargo ?? null,
    total: p.total,
    nivel: p.nivel,
    datos,
    ejercicios: ejercicios.get(correo) ?? null,
  };
});

const correos = new Set(filas.map((f) => f.correo));
if (correos.size !== filas.length) throw new Error("Correos repetidos en el insumo: la llave no es única");
const conEjercicios = filas.filter((f) => f.ejercicios).length;
console.log(
  `${filas.length} participantes · ${filas.filter((f) => f.tardio).length} tardíos · ` +
    `${csvRuta ? `${conEjercicios} con texto de ejercicios` : "sin CSV (no se cargan textos de ejercicios)"}`,
);
if (csvRuta && conEjercicios !== filas.length) {
  throw new Error(`El CSV no calza: ${filas.length - conEjercicios} personas sin fila en el CSV`);
}
if (dry) process.exit(0);

const sql = neon(loadDatabaseUrl());
for (const f of filas) {
  await sql`
    INSERT INTO colun_participantes
      (origen_id, correo, respondido_en, tardio, gerencia, cargo, total, nivel, datos, ejercicios)
    VALUES (${f.origenId}, ${f.correo}, ${f.fecha.toISOString()}, ${f.tardio}, ${f.gerencia}, ${f.cargo},
            ${f.total}, ${f.nivel}, ${JSON.stringify(f.datos)}::jsonb,
            ${f.ejercicios ? JSON.stringify(f.ejercicios) : null}::jsonb)
    ON CONFLICT (correo) DO UPDATE SET
      origen_id = EXCLUDED.origen_id, respondido_en = EXCLUDED.respondido_en, tardio = EXCLUDED.tardio,
      gerencia = EXCLUDED.gerencia, cargo = EXCLUDED.cargo, total = EXCLUDED.total, nivel = EXCLUDED.nivel,
      datos = EXCLUDED.datos,
      ejercicios = COALESCE(EXCLUDED.ejercicios, colun_participantes.ejercicios),
      cargado_en = now()`;
}
const [{ n }] = await sql`SELECT count(*)::int AS n FROM colun_participantes`;
console.log(`Listo: ${n} filas en colun_participantes.`);
