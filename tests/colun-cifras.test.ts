// Cifras de control del tablero de línea base de Colún.
//
// Con todos los filtros apagados, el tablero debe mostrar exactamente lo que
// pidió el encargo. Se comprueba dos veces con el mismo cálculo que usa la
// pantalla (`lib/colun/agregados.ts`):
//   1. contra el insumo JSON (si se pasa la carpeta en COLUN_INSUMOS);
//   2. contra lo cargado en la base (si hay DATABASE_URL en .env.local).
//
// Uso:
//   COLUN_INSUMOS=../adoOps.Digital/_insumos/colun npm run test:colun

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { desdeInsumo, MATRIZ_POR_DEFECTO, recalcular, type Participante } from "../lib/colun/modelo";
import {
  bloques,
  filtrar,
  matriz,
  oportunidades,
  porGerencia,
  r1,
  resumen,
} from "../lib/colun/agregados";

const ESPERADO = {
  n: 221,
  promedio: 59.1,
  mediana: 61,
  niveles: { Inicial: 43, "En desarrollo": 60, Aplicado: 59, Consolidado: 59 },
  dimensiones: { instrucciones_validacion: 17.3, procesos_soluciones: 22.3, seguridad_criterio: 13.0, asistentes: 6.5 },
  componentes: { casos: 40.6, ej22: 9.5, ej23: 6.4, ej24: 2.7 },
  productividad: { recomendado: 102, refuerzo: 119 },
  diseno: { recomendado: 31, refuerzo: 190 },
  cuadrantes: { "Activar proyecto": 103, "Desarrollar capacidades": 60, Alfabetizar: 43, "Movilizar talento": 15 },
  referentes: 45,
  usoDiarioPct: 27,
  gerencias: {
    Comercial: 68,
    "Ventas y Servicios Agrícolas": 35,
    Técnica: 33,
    Producción: 31,
    Contraloría: 12,
    Finanzas: 11,
    "Gerencia General": 11,
    "Personas y Relaciones Institucionales": 10,
    "Estrategia y TI": 5,
    "Sin clasificar": 5,
  },
  tardios: 37,
  tareas: 122,
};

function comprobar(ps: Participante[]) {
  const r = resumen(ps);
  assert.equal(r.n, ESPERADO.n, "n");
  assert.equal(r1(r.promedio), ESPERADO.promedio, "promedio");
  assert.equal(r.mediana, ESPERADO.mediana, "mediana");
  assert.deepEqual(r.niveles, ESPERADO.niveles, "niveles");
  for (const d of r.dimensiones) {
    assert.equal(r1(d.promedio), ESPERADO.dimensiones[d.id], `dimensión ${d.id}`);
  }
  for (const c of r.componentes) {
    assert.equal(r1(c.promedio), ESPERADO.componentes[c.id], `componente ${c.id}`);
  }
  const b = bloques(ps);
  assert.equal(b.productividad.recomendado, ESPERADO.productividad.recomendado);
  assert.equal(b.productividad.refuerzo, ESPERADO.productividad.refuerzo);
  assert.equal(b.diseno.recomendado, ESPERADO.diseno.recomendado);
  assert.equal(b.diseno.refuerzo, ESPERADO.diseno.refuerzo);
  const m = Object.fromEntries(matriz(ps, MATRIZ_POR_DEFECTO).map((c) => [c.id, c.n]));
  assert.deepEqual(m, ESPERADO.cuadrantes, "cuadrantes");
  assert.equal(r.referentes, ESPERADO.referentes, "referentes");
  assert.equal(Math.round((r.usoDiario / r.n) * 100), ESPERADO.usoDiarioPct, "uso diario");
  const g = Object.fromEntries(porGerencia(ps).map((x) => [x.gerencia, x.n]));
  assert.deepEqual(g, ESPERADO.gerencias, "gerencias");
  assert.equal(porGerencia(ps).at(-1)?.gerencia, "Sin clasificar", "Sin clasificar va al final");
  assert.equal(ps.length - filtrar(ps, { sinTardios: true }).length, ESPERADO.tardios, "tardíos");
  // 122 tareas con contenido: el insumo para la cartera de iniciativas.
  assert.equal(oportunidades(ps, MATRIZ_POR_DEFECTO).length, ESPERADO.tareas, "banco de oportunidades");
}

const carpeta = process.env.COLUN_INSUMOS;
const jsonRuta = carpeta ? join(carpeta, "colun_linea_base.json") : "";

test("cifras de control contra el insumo JSON", { skip: !carpeta || !existsSync(jsonRuta) }, () => {
  const insumo = JSON.parse(readFileSync(jsonRuta, "utf8")) as { participantes: Record<string, unknown>[] };
  const CORTE = new Date("2026-11-11T00:00:00-03:00");
  const ps = insumo.participantes.map((d) => {
    const [y, mo, da] = String(d.fecha).slice(0, 10).split("/").map(Number);
    const tardio = new Date(Date.UTC(y, mo - 1, da, 3)) >= CORTE;
    return desdeInsumo(
      { id: d.id as number, origenId: d.id as number, correo: String(d.correo), respondidoEn: "", tardio },
      d,
    );
  });
  comprobar(ps);

  // La revisión humana recalcula con las reglas del instrumento: con los mismos
  // criterios del insumo tiene que dar el insumo exacto, persona por persona.
  for (const p of ps) {
    const r = recalcular(p, { ej22: p.ej22.criterios, ej23: p.ej23.criterios, ej24: p.ej24.criterios });
    for (const k of ["ej22", "ej23", "ej24", "dimensiones", "total", "nivel", "bloqueProductividad", "brechasProductividad", "bloqueDiseno", "brechasDiseno"] as const)
      assert.deepEqual(r[k], p[k], `recalcular ${k} · id ${p.id}`);
  }

  // Cortes de fecha: antes del inicio de clases (4-nov) y antes del 11-nov.
  const fechaDe = (d: Record<string, unknown>) => String(d.fecha).slice(0, 10);
  assert.equal(insumo.participantes.filter((d) => fechaDe(d) < "2026/11/04").length, 117, "antes del 4-nov");
  assert.equal(insumo.participantes.filter((d) => fechaDe(d) < "2026/11/11").length, 184, "antes del 11-nov");
});

function databaseUrl(): string | null {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const ruta = new URL("../.env.local", import.meta.url);
  if (!existsSync(ruta)) return null;
  const linea = readFileSync(ruta, "utf8").split("\n").find((l) => l.startsWith("DATABASE_URL="));
  return linea ? linea.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "") : null;
}

const url = databaseUrl();

test("cifras de control contra lo cargado en la base", { skip: !url }, async () => {
  const sql = neon(url!);
  const filas = (await sql`
    SELECT id, origen_id, correo, respondido_en, tardio, datos FROM colun_participantes ORDER BY origen_id
  `) as { id: number; origen_id: number; correo: string; respondido_en: string; tardio: boolean; datos: Record<string, unknown> }[];
  const ps = filas.map((f) =>
    desdeInsumo(
      { id: f.id, origenId: f.origen_id, correo: f.correo, respondidoEn: String(f.respondido_en), tardio: f.tardio },
      f.datos,
    ),
  );
  comprobar(ps);
});
