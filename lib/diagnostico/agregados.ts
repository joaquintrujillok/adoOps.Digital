// Lo que se calcula sobre el grupo: cobertura, niveles, dimensiones, contexto
// declarado, declarado frente a demostrado y segmentos.
//
// Puro y determinista, igual que el motor. Recibe las respuestas ya
// puntuadas; no lee la base.

import { AUTONOMIA_ALTA, AUTONOMIA_ORDINAL, UMBRALES } from "./config";
import type { InstrumentoPublicado, Respuestas, Resultado } from "./tipos";

export interface Participante {
  id: number;
  identificador: string;
  respuestas: Respuestas;
  resultado: Resultado;
  ficticio: boolean;
}

export interface Agregado {
  invitados: number;
  iniciados: number;
  completos: number;
  cobertura: number;
  suficiente: boolean;
  avisoCobertura: string | null;
  totalPromedio: number | null;
  totalMediana: number | null;
  niveles: { nombre: string; n: number; pct: number }[];
  /** % del grupo en el nivel con más personas. Bajo = alta dispersión. */
  nivelMayoritarioPct: number;
  dimensiones: { id: string; nombre: string; pct: number; alerta: boolean }[];
  seguridad: { n: number; pct: number };
  contexto: { id: string; enunciado: string; opciones: { texto: string; n: number }[] }[];
  /** Filas: autonomía declarada (0–4). Columnas: nivel demostrado. */
  declarado: { autonomia: string; ordinal: number; porNivel: number[] }[];
  /** Declaran autonomía alta y quedan en el nivel más bajo. Uso interno: lleva identificador. */
  sobredeclaran: { id: number; identificador: string; autonomia: string; total: number }[];
  sobredeclaranPct: number;
  segmentos: { nombre: string; n: number; promedio: number; niveles: number[] }[];
  segmentosOcultos: number;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

function mediana(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : r1((s[m - 1] + s[m]) / 2);
}

export function agregar(pub: InstrumentoPublicado, todos: Participante[], invitados: number): Agregado {
  const completos = todos.filter((p) => p.resultado.completo && p.resultado.total !== null);
  const n = completos.length;
  const pct = (k: number) => (n ? r1((100 * k) / n) : 0);
  const cobertura = invitados > 0 ? n / invitados : 0;

  let avisoCobertura: string | null = null;
  if (n < UMBRALES.respuestasMinimas) {
    avisoCobertura = `Solo ${n} respuestas completas: con menos de ${UMBRALES.respuestasMinimas} no se pueden sacar conclusiones del grupo.`;
  } else if (invitados > 0 && cobertura < UMBRALES.coberturaMinima) {
    avisoCobertura = `Cobertura de ${Math.round(cobertura * 100)} % (${n} de ${invitados} invitados): bajo el ${Math.round(UMBRALES.coberturaMinima * 100)} % los resultados pueden no representar al grupo.`;
  }

  const totales = completos.map((p) => p.resultado.total as number);
  const ordenNiveles = [...pub.niveles].sort((a, b) => a.min - b.min);
  const niveles = ordenNiveles.map((nv) => {
    const k = completos.filter((p) => p.resultado.nivel === nv.nombre).length;
    return { nombre: nv.nombre, n: k, pct: pct(k) };
  });

  const dimensiones = pub.dimensiones.map((d) => {
    const vals = completos.map((p) => p.resultado.dimensiones.find((x) => x.id === d.id)?.pct ?? 0);
    return {
      id: d.id,
      nombre: d.nombre,
      pct: vals.length ? r1(vals.reduce((s, x) => s + x, 0) / vals.length) : 0,
      alerta: Boolean(d.alerta_independiente),
    };
  });

  const conAlerta = completos.filter((p) => p.resultado.alertas.length > 0).length;

  const contexto = pub.contexto.map((q) => ({
    id: q.id,
    enunciado: q.enunciado,
    opciones: q.opciones.map((texto) => ({
      texto,
      n: completos.filter((p) => {
        const r = p.respuestas[q.id];
        return Array.isArray(r) ? r.includes(texto) : r === texto;
      }).length,
    })),
  }));

  const etiquetas = Object.entries(AUTONOMIA_ORDINAL).sort((a, b) => a[1] - b[1]);
  const declarado = etiquetas.map(([autonomia, ordinal]) => ({
    autonomia,
    ordinal,
    porNivel: ordenNiveles.map((nv) => completos.filter((p) => p.respuestas.P4 === autonomia && p.resultado.nivel === nv.nombre).length),
  }));

  const nivelBajo = ordenNiveles[0]?.nombre;
  const sobredeclaran = completos
    .filter((p) => (AUTONOMIA_ORDINAL[String(p.respuestas.P4)] ?? 0) >= AUTONOMIA_ALTA && p.resultado.nivel === nivelBajo)
    .map((p) => ({ id: p.id, identificador: p.identificador, autonomia: String(p.respuestas.P4), total: p.resultado.total as number }));

  // Segmentos por área (P1). Un grupo chico no se muestra: con tres personas,
  // un promedio por área es casi una ficha individual.
  const porArea = new Map<string, typeof completos>();
  for (const p of completos) {
    const a = typeof p.respuestas.P1 === "string" ? p.respuestas.P1 : "Sin indicar";
    if (a === "Prefiero no indicar") continue;
    porArea.set(a, [...(porArea.get(a) ?? []), p]);
  }
  const segmentos: Agregado["segmentos"] = [];
  let segmentosOcultos = 0;
  for (const [nombre, ps] of porArea) {
    if (ps.length < UMBRALES.grupoMinimoSegmento) {
      segmentosOcultos++;
      continue;
    }
    segmentos.push({
      nombre,
      n: ps.length,
      promedio: r1(ps.reduce((s, p) => s + (p.resultado.total as number), 0) / ps.length),
      niveles: ordenNiveles.map((nv) => ps.filter((p) => p.resultado.nivel === nv.nombre).length),
    });
  }
  segmentos.sort((a, b) => b.n - a.n);

  return {
    invitados,
    iniciados: todos.length,
    completos: n,
    cobertura,
    suficiente: avisoCobertura === null,
    avisoCobertura,
    totalPromedio: n ? r1(totales.reduce((s, x) => s + x, 0) / n) : null,
    totalMediana: mediana(totales),
    niveles,
    nivelMayoritarioPct: n ? Math.max(...niveles.map((x) => x.pct)) : 0,
    dimensiones,
    seguridad: { n: conAlerta, pct: pct(conAlerta) },
    contexto,
    declarado,
    sobredeclaran,
    sobredeclaranPct: pct(sobredeclaran.length),
    segmentos,
    segmentosOcultos,
  };
}
