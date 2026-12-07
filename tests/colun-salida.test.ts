// Evaluación de salida de Colún: instrumento, validación y puntuación.
// Funciones puras; no toca la base.  npx tsx --test tests/colun-salida.test.ts

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESPEDIDA, INTRO, PREGUNTAS, PROGRAMA, SUBTITULO, TITULO, textoTiempos, validar, type Respuestas } from "../lib/colun/instrumento-salida";
import { CASOS_SALIDA, puntuar, type Correcciones } from "../lib/colun/salida";

const q = (id: string) => PREGUNTAS.find((p) => p.id === id)!;

test("el instrumento tiene 28 preguntas con los tipos del encargo", () => {
  assert.equal(PREGUNTAS.length, 28);
  assert.deepEqual(PREGUNTAS.map((p) => p.n), Array.from({ length: 28 }, (_, i) => i + 1));
  const tipo = (t: string) => PREGUNTAS.filter((p) => p.tipo === t).map((p) => p.n);
  assert.deepEqual(tipo("unica"), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 18, 20, 22, 26, 27]);
  assert.deepEqual(tipo("casillas"), [17, 19]);
  assert.deepEqual(tipo("cuadricula"), [25]);
  assert.deepEqual(tipo("correo"), [1]);
  assert.deepEqual(tipo("parrafo"), [13, 14, 15, 21, 23, 28]);
  assert.deepEqual(tipo("tiempos"), [24]);
  assert.deepEqual(PREGUNTAS.filter((p) => !p.obligatoria).map((p) => p.n), [28]);
});

test("los enunciados están tal cual en instrumento_salida.md (si está disponible)", (t) => {
  const ruta = process.env.COLUN_INSUMOS && `${process.env.COLUN_INSUMOS}/instrumento_salida.md`;
  if (!ruta) return t.skip("sin COLUN_INSUMOS");
  const md = readFileSync(ruta, "utf8").replace(/\\/g, "");
  for (const p of PREGUNTAS) {
    assert.ok(md.includes(p.enunciado), `Pregunta ${p.n}: el enunciado no coincide`);
    for (const extra of [p.ayuda, p.introSeccion, ...(p.detalle ?? [])].filter(Boolean) as string[])
      assert.ok(md.includes(extra), `Pregunta ${p.n}: «${extra.slice(0, 40)}…» no coincide`);
    for (const o of p.opciones ?? []) {
      if (p.tipo === "cuadricula") continue;
      assert.ok(md.includes(o.texto), `Pregunta ${p.n}: la opción «${o.texto}» no coincide`);
    }
  }
  for (const t of [...INTRO, DESPEDIDA, TITULO, SUBTITULO, PROGRAMA]) assert.ok(md.includes(t), `«${t.slice(0, 40)}…» no coincide`);
});

test("la clave no está en el módulo que llega al navegador", () => {
  const cliente = readFileSync(new URL("../lib/colun/instrumento-salida.ts", import.meta.url), "utf8");
  const form = readFileSync(new URL("../components/colun/FormSalida.tsx", import.meta.url), "utf8");
  assert.ok(!/salida["']|CASOS_SALIDA|clave:/.test(cliente));
  assert.ok(!form.includes("lib/colun/salida\"") && !form.includes("salida-datos"));
});

test("validación: correo, casillas excluyentes y máximo, cuadrícula y tiempos", () => {
  assert.deepEqual(validar(q("p1"), "  Ana.Perez@Colun.CL "), { ok: true, valor: "ana.perez@colun.cl" });
  assert.equal(validar(q("p1"), "ana").ok, false);
  assert.equal(validar(q("p17"), ["A", "H"]).ok, false);
  assert.deepEqual(validar(q("p17"), ["C", "A"]), { ok: true, valor: ["A", "C"] });
  assert.equal(validar(q("p19"), ["A", "B", "C", "D"]).ok, false);
  assert.equal(validar(q("p19"), ["H"]).ok, true);
  assert.equal(validar(q("p19"), ["H", "I"]).ok, false);
  assert.equal(validar(q("p25"), { calidad: "mejoro_algo" }).ok, false);
  assert.equal(
    validar(q("p25"), { calidad: "mejoro_algo", errores: "mantuvo", informacion: "empeoro", decisiones: "no_observado" }).ok,
    true,
  );
  assert.equal(validar(q("p24"), { antes: "30" }).ok, false, "exige el selector");
  const t = validar(q("p24"), { antes: "30", despues: "45", frecuencia: "", tipo: "estimado" });
  assert.ok(t.ok);
  // Acepta que el tiempo haya aumentado.
  assert.deepEqual(t.valor, { antes: 30, despues: 45, frecuencia: null, tipo: "estimado", comentario: "" });
  assert.equal(
    textoTiempos(t.valor as never),
    "Antes: 30 minutos por ejecución. Después: 45 minutos por ejecución. Frecuencia aproximada: ___ ejecuciones al mes. Estimados.",
  );
  assert.equal(validar(q("p28"), "").ok, true, "la 28 es opcional");
  assert.equal(validar(q("p27"), "NA").ok, true);
});

const todoBien: Respuestas = Object.fromEntries(CASOS_SALIDA.map((c) => [c.p, c.clave]));
const corr = (e13: number[], e14: number[], e15: number[]): Correcciones => ({
  ej13: { criterios: e13, por: "t", en: "" },
  ej14: { criterios: e14, por: "t", en: "" },
  ej15: { criterios: e15, por: "t", en: "" },
});

test("puntuación: sin corrección el total es pendiente, nunca cero", () => {
  const s = puntuar(todoBien, null);
  assert.equal(s.casosTotal, 50);
  assert.equal(s.total, null);
  assert.equal(s.nivel, null);
  assert.deepEqual(s.pendientes, ["ej13", "ej14", "ej15"]);
  assert.equal(s.dimensiones.seguridad_criterio, 15, "seguridad no depende de ejercicios");
  assert.equal(s.dimensiones.instrucciones_validacion, null);
  assert.equal(s.bloqueProductividad, null);
});

test("puntuación: casos, dimensiones, total, nivel y bloques", () => {
  const r: Respuestas = { ...todoBien, p4: "E", p11: "A" }; // "No lo sé" y una incorrecta
  const s = puntuar(r, corr([5, 5, 3, 2], [3, 3, 3, 3], [2, 3]));
  assert.equal(s.casosTotal, 40);
  assert.deepEqual(s.ejercicios, { ej13: 15, ej14: 12, ej15: 5 });
  assert.deepEqual(s.dimensiones, {
    instrucciones_validacion: 5 + 0 + 15,
    procesos_soluciones: 20 + 12,
    seguridad_criterio: 15,
    asistentes: 0 + 5,
  });
  assert.equal(s.total, 72);
  assert.equal(s.nivel, "Aplicado");
  assert.equal(s.bloqueProductividad, "Recomendado");
  assert.equal(s.bloqueDiseno, "Requiere refuerzo");
});

test("bloques: la pregunta 6 es obligatoria para productividad", () => {
  const s = puntuar({ ...todoBien, p6: "B" }, corr([5, 5, 5, 5], [5, 5, 5, 5], [5, 5]));
  assert.equal(s.total, 95);
  assert.equal(s.bloqueProductividad, "Requiere refuerzo");
  assert.equal(s.bloqueDiseno, "Requiere refuerzo");
});

test("corrección inválida (valores fuera de 0/2/3/5) cuenta como pendiente", () => {
  const s = puntuar(todoBien, corr([5, 5, 4, 5], [5, 5, 5, 5], [5, 5]));
  assert.deepEqual(s.pendientes, ["ej13"]);
  assert.equal(s.total, null);
});
