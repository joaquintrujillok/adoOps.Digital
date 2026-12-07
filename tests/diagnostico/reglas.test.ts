import { test } from "node:test";
import assert from "node:assert/strict";
import { agregar, type Participante } from "../../lib/diagnostico/agregados";
import { aplicarAdaptacion, puntuar } from "../../lib/diagnostico/motor";
import { REGLAS_POR_DEFECTO, evaluarReglas, proponer } from "../../lib/diagnostico/reglas";
import type { Respuestas } from "../../lib/diagnostico/tipos";
import { BASE, CLAVES, LEV, VALORES } from "./fixture";

// Las reglas por defecto miran dimensiones con los ids del instrumento real.
const base = {
  ...BASE,
  dimensiones: BASE.dimensiones.map((d, i) => ({ ...d, id: ["comprension_instrucciones", "aplicacion", "evaluacion_critica", "seguridad"][i] })),
  items: BASE.items.map((it) => ({
    ...it,
    dimension: { d1: "comprension_instrucciones", d2: "aplicacion", d3: "evaluacion_critica", d4: "seguridad" }[it.dimension]!,
  })),
};
const pub = aplicarAdaptacion(base, { valores: VALORES, enunciados: {}, opcionesContexto: { P1: ["Ventas"] }, origen: {} }, LEV, "estandar");

function persona(id: number, resp: Respuestas): Participante {
  return { id, identificador: `p${id}`, respuestas: resp, resultado: puntuar(pub, resp), ficticio: true };
}

test("brecha de seguridad y sobredeclaración encienden R3 y R4", () => {
  const ps: Participante[] = [];
  // 10 personas: bien en todo salvo seguridad (P14 mal).
  for (let i = 0; i < 10; i++) ps.push(persona(i, { P1: "Ventas", P4: "No la utilizo", ...CLAVES, P14: "A" }));
  // 4 declaran diseñar soluciones y fallan todo.
  for (let i = 10; i < 14; i++) ps.push(persona(i, { P1: "Ventas", P4: "Puedo diseñar soluciones reutilizables", ...Object.fromEntries(Object.keys(CLAVES).map((k) => [k, "NS"])) }));

  const ag = agregar(pub, ps, 20);
  assert.equal(ag.completos, 14);
  assert.equal(ag.seguridad.n, 14);
  assert.equal(ag.sobredeclaran.length, 4);
  assert.equal(ag.cobertura, 0.7);
  assert.equal(ag.suficiente, true);

  const act = evaluarReglas(ag, REGLAS_POR_DEFECTO);
  const enc = act.filter((a) => a.encendida).map((a) => a.regla.codigo);
  assert.ok(enc.includes("R3"));
  assert.ok(enc.includes("R4"));

  const prop = proponer(ag, act, LEV);
  assert.equal(prop.horasDisponibles, 12);
  assert.equal(prop.horasRecomendadas, prop.modulos.reduce((s, m) => s + m.horas, 0));
});

test("cobertura insuficiente con pocas respuestas", () => {
  const ag = agregar(pub, [persona(1, { P1: "Ventas", P4: "No la utilizo", ...CLAVES })], 30);
  assert.equal(ag.suficiente, false);
  assert.ok(ag.avisoCobertura);
});

test("un segmento con menos de 5 personas no se muestra", () => {
  const ps = Array.from({ length: 9 }, (_, i) => persona(i, { P1: i < 6 ? "Ventas" : "Operaciones", P4: "No la utilizo", ...CLAVES }));
  const ag = agregar(pub, ps, 9);
  assert.deepEqual(ag.segmentos.map((s) => s.nombre), ["Ventas"]);
  assert.equal(ag.segmentosOcultos, 1);
});
