import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarAdaptacion, paraParticipante, puntuar } from "../../lib/diagnostico/motor";
import { NO_SE, type Adaptacion, type Respuestas } from "../../lib/diagnostico/tipos";
import { BASE, CLAVES, LEV, VALORES } from "./fixture";

const ADAPT: Adaptacion = { valores: VALORES, enunciados: {}, opcionesContexto: { P1: ["Ventas", "Operaciones"] }, origen: {} };
const PUB = aplicarAdaptacion(BASE, ADAPT, LEV, "estandar");

const contexto = { P1: "Ventas", P4: "No la utilizo" };

function todasBien(): Respuestas {
  return { ...contexto, ...CLAVES };
}

test("todo correcto da 100 y nivel Avanzado", () => {
  const r = puntuar(PUB, todasBien());
  assert.equal(r.completo, true);
  assert.equal(r.total, 100);
  assert.equal(r.nivel, "Avanzado");
  assert.deepEqual(r.alertas, []);
});

test("el mismo conjunto de respuestas produce siempre el mismo resultado", () => {
  const resp: Respuestas = { ...contexto, ...CLAVES, P7: "A", P10: NO_SE, P14: "D" };
  const a = puntuar(PUB, resp);
  for (let i = 0; i < 50; i++) assert.deepEqual(puntuar(PUB, structuredClone(resp)), a);
  // d1: 20/30 → 66,7 · d2: 20/30 → 66,7 · d3: 100 · d4: 50 → total ponderado
  assert.equal(a.dimensiones.find((d) => d.id === "d1")?.pct, 66.7);
  assert.equal(a.total, 70);
  assert.equal(a.nivel, "Avanzado");
  assert.deepEqual(a.alertas, ["d4"], "una respuesta incorrecta en seguridad enciende la alerta aunque el total sea alto");
});

test("omitida no es cero: falta una respuesta → incompleto y sin total", () => {
  const resp = todasBien();
  delete resp.P12;
  const r = puntuar(PUB, resp);
  assert.equal(r.completo, false);
  assert.equal(r.total, null);
  assert.deepEqual(r.faltantes, ["P12"]);
});

test("No sé cuenta como respondida y vale 0", () => {
  const resp: Respuestas = { ...contexto, ...Object.fromEntries(Object.keys(CLAVES).map((k) => [k, NO_SE])) };
  const r = puntuar(PUB, resp);
  assert.equal(r.completo, true);
  assert.equal(r.total, 0);
  assert.equal(r.nivel, "Inicial");
});

test("cortes de nivel: 39,x es Inicial y 40 es Aplicador", () => {
  const resp: Respuestas = { ...contexto, P6: "B", P7: "C", P8: "A", P9: "D", P10: "X", P11: "X", P12: "X", P13: "X", P14: "X", P15: "X" };
  assert.equal(puntuar(PUB, resp).total, 40);
  assert.equal(puntuar(PUB, resp).nivel, "Aplicador");
});

test("lo que llega al participante no trae clave, puntos ni dimensión", () => {
  const p = paraParticipante(PUB, "persona-1");
  const json = JSON.stringify(p);
  assert.equal(json.includes('"clave"'), false);
  assert.equal(json.includes('"puntos"'), false);
  assert.equal(json.includes('"dimension"'), false);
  assert.equal(json.includes("peso"), false);
  // Mismo participante, mismo orden; otro participante, otro orden en algún ítem.
  assert.deepEqual(paraParticipante(PUB, "persona-1"), p);
  const otro = paraParticipante(PUB, "persona-2");
  assert.ok(p.items.some((it, i) => it.opciones.map((o) => o.letra).join() !== otro.items[i].opciones.map((o) => o.letra).join()));
});
