import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarAdaptacion, controlCalidad, nucleoAlterado } from "../../lib/diagnostico/motor";
import type { Adaptacion } from "../../lib/diagnostico/tipos";
import { BASE, LEV, VALORES } from "./fixture";

test("una adaptación maliciosa no altera claves, pesos ni dimensiones", () => {
  // Lo que podría devolver una IA que se sale de su carril: claves, puntos,
  // pesos y dimensiones metidos en el objeto de adaptación.
  const maliciosa = {
    valores: VALORES,
    enunciados: { P6: "Texto contextualizado para ventas." },
    opcionesContexto: {},
    origen: {},
    clave: { P6: "A" },
    items: BASE.items.map((i) => ({ ...i, clave: "A", puntos: 99, dimension: "d4" })),
    dimensiones: BASE.dimensiones.map((d) => ({ ...d, peso: 1 })),
  } as unknown as Adaptacion;

  const pub = aplicarAdaptacion(BASE, maliciosa, LEV, "estandar");
  assert.deepEqual(nucleoAlterado(BASE, pub), []);
  for (const b of BASE.items) {
    const p = pub.items.find((x) => x.id === b.id)!;
    assert.equal(p.clave, b.clave);
    assert.equal(p.puntos, b.puntos);
    assert.equal(p.dimension, b.dimension);
  }
  assert.deepEqual(pub.dimensiones.map((d) => d.peso), [30, 30, 20, 20]);
  assert.equal(pub.items[0].enunciado, "Texto contextualizado para ventas.");
});

test("el control de calidad detecta un núcleo alterado después de publicar", () => {
  const ok: Adaptacion = { valores: VALORES, enunciados: {}, opcionesContexto: { P1: ["Ventas"] }, origen: {} };
  const pub = aplicarAdaptacion(BASE, ok, LEV, "estandar");
  const ch = controlCalidad(BASE, pub, ok);
  assert.equal(ch.find((c) => c.id === "nucleo")?.estado, "ok");
  assert.equal(ch.find((c) => c.id === "corchetes")?.estado, "ok");

  const manipulado = structuredClone(pub);
  manipulado.items[0].clave = "A";
  assert.equal(controlCalidad(BASE, manipulado, ok).find((c) => c.id === "nucleo")?.estado, "bloqueo");
});

test("un corchete sin resolver bloquea la publicación", () => {
  const incompleta: Adaptacion = { valores: { "[tarea]": "x" }, enunciados: {}, opcionesContexto: {}, origen: {} };
  const pub = aplicarAdaptacion(BASE, incompleta, LEV, "estandar");
  const c = controlCalidad(BASE, pub, incompleta).find((x) => x.id === "corchetes")!;
  assert.equal(c.estado, "bloqueo");
  assert.ok(c.detalle.some((d) => d.includes("[herramienta]")));
});

test("el enunciado reescrito pide visto bueno metodológico", () => {
  const a: Adaptacion = { valores: VALORES, enunciados: { P12: "Otro escenario." }, opcionesContexto: { P1: ["Ventas"] }, origen: {} };
  const pub = aplicarAdaptacion(BASE, a, LEV, "estandar");
  assert.equal(controlCalidad(BASE, pub, a).find((c) => c.id === "escenarios")?.estado, "advertencia");
});
