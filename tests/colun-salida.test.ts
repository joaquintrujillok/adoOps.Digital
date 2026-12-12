// Evaluación de salida de Colún: instrumento, validación y puntuación.
// Funciones puras; no toca la base.  npx tsx --test tests/colun-salida.test.ts

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESPEDIDA, PREGUNTAS, textoTiempos, validar, type Respuestas } from "../lib/colun/instrumento-salida";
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
  // La portada (TITULO, INTRO) se reescribió a pedido de Colún el 09-12-2026 y
  // ya no copia el documento original; solo la despedida se compara.
  for (const t of [DESPEDIDA]) assert.ok(md.includes(t), `«${t.slice(0, 40)}…» no coincide`);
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

// ── Contraste (Parte 3) con cinco salidas ficticias ─────────────────────────

import { adopcion, competencias, emparejar, filtrarPares, impactoTiempo, matrizActualizada, mejoras, transferencia, utilidad } from "../lib/colun/contraste";
import { desdeInsumo, MATRIZ_POR_DEFECTO, type Participante } from "../lib/colun/modelo";
import type { FilaSalida } from "../lib/colun/salida-datos";

function base(id: number, total: number, gerencia: string): Participante {
  const ej = (c: number[]) => ({ criterios: c, total: c.reduce((a, b) => a + b, 0) });
  return desdeInsumo(
    { id, origenId: id, correo: `p${id}@x.cl`, respondidoEn: "2026-11-03T12:00:00Z", tardio: false },
    {
      gerencia, frecuencia: "B", autonomia: "B", acceso_gemini: "A", info_tarea: "E", usos: ["A"], barreras: ["F"],
      casos: {}, casos_total: 30, ej22: ej([2, 2, 2, 2]), ej23: ej([2, 2, 2, 2]), ej24: ej([2, 2]),
      dimensiones: { instrucciones_validacion: 10, procesos_soluciones: 10, seguridad_criterio: 5, asistentes: 5 },
      total, nivel: total >= 60 ? "Aplicado" : "En desarrollo",
    },
  );
}
const todasBien: Respuestas = { p3: "B", p4: "D", p5: "C", p6: "A", p7: "D", p8: "B", p9: "C", p10: "A", p11: "D", p12: "B" };
const corrTope: Correcciones = {
  ej13: { criterios: [5, 5, 5, 5], por: "t", en: "" },
  ej14: { criterios: [5, 5, 5, 5], por: "t", en: "" },
  ej15: { criterios: [5, 5], por: "t", en: "" },
};
function salida(id: number, pid: number | null, extra: Respuestas, corr: Correcciones | null): FilaSalida {
  return {
    id, correo: `s${id}@x.cl`, participanteId: pid, estado: "completa", correccion: corr, sugerencia: null,
    respuestas: { ...todasBien, p2: "A", p16: "E", p17: ["A", "C"], p18: "D", p19: ["H"], p20: "A", p22: "E", p27: "5", ...extra },
    iniciadoEn: "", actualizadoEn: "", completadoEn: "",
  };
}

test("contraste: n, competencias solo con corrección completa, adopción en pp y matriz", () => {
  const todos = [base(1, 50, "Comercial"), base(2, 70, "Comercial"), base(3, 40, "Técnica"), base(4, 55, "Técnica")];
  const filas = [
    salida(1, 1, {}, corrTope),
    salida(2, 2, { p22: "A", p27: "3" }, corrTope),
    salida(3, 3, { p2: "B", p24: { antes: 60, despues: 20, frecuencia: 10, tipo: "registrado", comentario: "" } }, null),
    salida(4, 4, { p24: { antes: 30, despues: 20, frecuencia: null, tipo: "estimado", comentario: "" }, p25: { calidad: "mejoro_mucho", errores: "no_observado" } }, corrTope),
    salida(5, null, { p2: "D" }, null),
  ];
  const pares = emparejar(todos, filas);
  assert.equal(pares.length, 5);
  assert.equal(pares.filter((x) => !x.p).length, 1, "una sin pareja");

  const c = competencias(pares);
  assert.equal(c.n, 3, "solo pares con corrección completa");
  assert.equal(c.final, 100);
  assert.equal(Math.round(c.inicial * 10) / 10, 58.3);
  assert.equal(c.suben, 3);

  const frec = adopcion(pares).find((a) => a.titulo === "Frecuencia de uso")!;
  assert.equal(frec.n, 4);
  assert.equal(frec.filas.find((f) => f.letra === "B")!.inicial, 100);
  assert.equal(frec.filas.find((f) => f.letra === "E")!.final, 100);

  const t = transferencia(pares);
  assert.equal(t.n, 5);
  assert.equal(t.aplicada, 80, "4 de 5 en D/E/F");

  const it = impactoTiempo(pares);
  assert.deepEqual(it.tipos.map((x) => [x.tipo, x.n, x.medianaPorEjecucion]), [["registrado", 1, 40], ["estimado", 1, 10]]);
  assert.equal(it.tipos[0].medianaHorasMes, 40 * 10 / 60);
  assert.equal(it.tipos[1].medianaHorasMes, null, "sin frecuencia no hay horas al mes");

  const m = mejoras(pares);
  assert.equal(m[0].pct, 100);
  assert.equal(m[1].n, 0, "no observado no cuenta");
  assert.equal(utilidad(pares).pct45, 80);

  // Gerencia Técnica: solo pares 3 y 4; la sin pareja queda fuera.
  const tec = filtrarPares(pares, todos.filter((p) => p.gerencia === "Técnica"), true, { gerencia: "Técnica" });
  assert.deepEqual(tec.map((x) => x.f.id), [3, 4]);
  assert.deepEqual(filtrarPares(pares, todos, false, { bloque: "B" }).map((x) => x.f.id), [3]);

  // Matriz: persona 2 (70, P11 E → Movilizar) cierra con 100 y P22 A → sigue Movilizar.
  const mat = matrizActualizada(pares, MATRIZ_POR_DEFECTO);
  assert.deepEqual(mat.map((x) => [x.par.f.id, x.antes, x.despues]), [
    [1, "Alfabetizar", "Activar proyecto"],
    [2, "Movilizar talento", "Movilizar talento"],
    [4, "Alfabetizar", "Activar proyecto"],
  ]);
});

test("propuesta de la IA: cuenta como preliminar; la corrección humana manda", () => {
  const sug = { puntajes: { ej13: [5, 5, 5, 5], ej14: [3, 3, 3, 3], ej15: [2, 2] }, motivos: {}, modelo: "t", en: "" };
  const s = puntuar(todasBien, null, sug);
  assert.equal(s.total, 50 + 20 + 12 + 4);
  assert.deepEqual(s.preliminares, ["ej13", "ej14", "ej15"]);
  const mixta = puntuar(todasBien, { ej14: { criterios: [5, 5, 5, 5], por: "t", en: "" } }, sug);
  assert.deepEqual(mixta.preliminares, ["ej13", "ej15"]);
  assert.equal(mixta.ejercicios.ej14, 20, "la corrección guardada reemplaza a la propuesta");
  const mala = puntuar(todasBien, null, { ...sug, puntajes: { ...sug.puntajes, ej15: [4, 4] } });
  assert.equal(mala.total, null, "una propuesta fuera de la rúbrica no cuenta");
  assert.deepEqual(mala.pendientes, ["ej15"]);
});

test("contraste: por defecto quedan fuera quienes no cursaron; candidatos de pareja", async () => {
  const { candidatosPareja, OPCIONES_BLOQUE } = await import("../lib/colun/contraste");
  const todos = [base(1, 50, "Comercial"), base(2, 70, "Comercial")];
  const pares = emparejar(todos, [salida(1, 1, {}, corrTope), salida(2, 2, { p2: "D" }, corrTope)]);
  assert.deepEqual(filtrarPares(pares, todos, false, {}).map((x) => x.f.id), [1]);
  assert.deepEqual(filtrarPares(pares, todos, false, { bloque: "todos" }).map((x) => x.f.id), [1, 2]);
  assert.deepEqual(filtrarPares(pares, todos, false, { bloque: "D" }).map((x) => x.f.id), [2]);
  assert.equal(OPCIONES_BLOQUE[0].id, "");

  // p1@x.cld: mismo usuario con otro dominio (0) o a dos letras de p2@x.cl (2); excluye a quien ya tiene salida.
  assert.deepEqual(candidatosPareja("p1@x.cld", todos, new Set()).map((x) => [x.p.id, x.d]), [[1, 0], [2, 2]]);
  assert.deepEqual(candidatosPareja("p1@x.cld", todos, new Set([1])).map((x) => x.p.id), [2]);
  assert.deepEqual(candidatosPareja("alguien.distinto@otra.cl", todos, new Set()), []);
});

test("adopción: polaridad y resumen para leer si el cambio es bueno", () => {
  const todos = [base(1, 50, "Comercial")];
  const [a] = adopcion(emparejar(todos, [salida(1, 1, {}, corrTope)]));
  assert.equal(a.titulo, "Frecuencia de uso");
  assert.equal(a.filas.find((f) => f.letra === "A")!.polaridad, -1, "más «Nunca» es peor");
  assert.equal(a.filas.find((f) => f.letra === "E")!.polaridad, 1);
  assert.deepEqual([a.resumen.inicial, a.resumen.final], [0, 100], "B → E: de 0 % a 100 % usa 3+ veces por semana");
});

test("abiertas: temas de la pregunta 28 y casos declarados", async () => {
  const { temasP28, casosDeclarados, sinContenido } = await import("../lib/colun/abiertas");
  const f = (id: number, r: Respuestas) => ({ id, respuestas: r });
  const filas = [
    f(1, { p28: "Más talleres prácticos por área de trabajo", p22: "E", p21: "Automaticé el reporte de stock" }),
    f(2, { p28: "Tiempo para practicar fuera del horario", p22: "A", p21: "no apliqué" }),
    f(3, { p28: "no lo sé", p22: "D", p21: "." }),
    f(4, { p28: ".", p22: "F", p21: "Formulario de clientes con Apps Script" }),
  ];
  assert.ok(sinContenido(".") && sinContenido("No lo se") && sinContenido("ninguna sugerencia") && !sinContenido("Tiempo"));
  const t = temasP28(filas);
  assert.equal(t.conTexto, 2);
  const n = (id: string) => t.temas.find((x) => x.id === id)!.n;
  assert.equal(n("practica"), 2);
  assert.equal(n("area"), 1);
  assert.equal(n("tiempo"), 1);
  assert.deepEqual(casosDeclarados(filas).map((x) => x.id), [4, 1], "D–F con texto, F primero");
});

test("exportación: una fila por par, textos traducidos, vacío sin corrección y CSV sin fórmulas", async () => {
  const { tablaContraste, tablaRespuestas, tablaCompleta, csv } = await import("../lib/colun/exportar");
  const todos = [base(1, 50, "Comercial")];
  const pares = emparejar(todos, [
    salida(1, 1, { p21: "=HYPERLINK(\"x\")", p24: { antes: 60, despues: 1.5, frecuencia: null, tipo: "estimado", comentario: "" } }, corrTope),
    salida(2, null, { p25: { calidad: "mejoro_algo" } }, null),
  ]);
  const c = tablaContraste(pares, MATRIZ_POR_DEFECTO);
  const col = (t: string) => c[0].indexOf(t);
  assert.ok(c.every((f) => f.length === c[0].length), "todas las filas tienen el ancho del encabezado");
  assert.deepEqual(["Total inicial (/100)", "Total cierre (/100)", "Diferencia", "Lectura"].map((t) => c[1][col(t)]), [50, 100, 50, "mejora"]);
  assert.equal(c[1][col("Frecuencia de uso inicial")], "Menos de una vez por semana");
  assert.equal(c[1][col("Frecuencia de uso cierre")], "Todos los días o casi todos");
  assert.equal(c[2][col("Total cierre (/100)")], null, "sin corrección no es cero");
  assert.equal(c[2][col("Puntaje de cierre")], "Pendiente");

  const r = tablaRespuestas(pares);
  assert.ok(r.every((f) => f.length === r[0].length));
  assert.equal(r[2][r[0].indexOf("P25. Cambio en calidad y exactitud del entregable")], "mejoró algo");

  const texto = csv(tablaCompleta(pares, MATRIZ_POR_DEFECTO));
  assert.ok(texto.startsWith("﻿Correo;"));
  assert.ok(texto.includes("\"'=HYPERLINK(\"\"x\"\")\""), "el texto con = no queda como fórmula");
  assert.ok(texto.includes(";1,5;"), "decimal con coma");
});

test("xlsx: se puede volver a leer, con tildes, saltos de línea y símbolos", async () => {
  const { libroXlsx, columna } = await import("../lib/colun/xlsx");
  const { readSheet } = await import("read-excel-file/node");
  assert.deepEqual([0, 25, 26, 701, 702].map(columna), ["A", "Z", "AA", "ZZ", "AAA"]);
  const libro = libroXlsx([{ nombre: "Uno", filas: [["Área", "n"], ["a <b> & \"c\"\n=1+1\u0001", 3.5], [null, 0]] }]);
  const filas = (await readSheet(Buffer.from(libro))) as unknown[][];
  assert.deepEqual(filas, [["Área", "n"], ["a <b> & \"c\"\n=1+1", 3.5], [null, 0]]);
});
