// La IA del motor de diagnóstico: proponer textos, nunca decidir cifras.
//
// Dos llamadas por assessment:
//   1. adaptar(): propone el valor de cada campo entre corchetes y, si aporta,
//      un enunciado contextualizado por ítem. NO recibe las claves (no las
//      necesita) y lo que devuelve pasa por `aplicarAdaptacion`, que solo lee
//      textos: aunque devolviera una clave, no tendría por dónde entrar.
//   2. redactar(): escribe el informe a partir de cifras YA calculadas por el
//      motor y de las reglas activadas. NO recibe nombres, correos ni
//      seudónimos: el informe del cliente no puede filtrar a nadie porque el
//      modelo nunca los vio.
//
// Si no hay OPENAI_API_KEY o la llamada falla, ambas devuelven una versión
// determinista: la demo no se puede caer en medio de la reunión.

import OpenAI from "openai";
import { medirUso, type UsoModelo } from "@/lib/reuniones/costo";
import type { Agregado } from "./agregados";
import { corchetesDe } from "./motor";
import type { Activacion, Propuesta } from "./reglas";
import type { Adaptacion, Instrumento, Levantamiento } from "./tipos";

const MODELO = process.env.DIAG_MODEL || "gpt-5.6-terra";

let _c: OpenAI | null = null;
function cliente(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) return null;
  if (!_c) _c = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return _c;
}

// ─── Contexto del levantamiento, en texto ────────────────────────────────────

function resumenLevantamiento(l: Levantamiento): string {
  const no = "NO DEFINIDO (no asumir)";
  return [
    `Cliente: ${l.a01?.empresa ?? "-"} · industria: ${l.a01?.industria || "-"} · iniciativa: ${l.a01?.iniciativa || "-"}`,
    `Objetivo: ${l.a02?.objetivo || "-"}; resultados esperados: ${(l.a02?.resultados ?? []).filter(Boolean).join("; ") || "-"}`,
    `Participantes (roles/áreas): ${(l.a04?.roles ?? []).join(", ") || "-"}`,
    `Tareas o procesos a mejorar: ${l.a05 === null || !l.a05?.tareas?.length ? no : l.a05.tareas.join("; ")}`,
    `Herramientas disponibles: ${l.a06 === null || !l.a06?.herramientas?.length ? no : `${l.a06.herramientas.join(", ")}${l.a06.accesos ? ` (${l.a06.accesos})` : ""}`}`,
    `Competencias a priorizar: ${[...(l.a08?.competencias ?? []), l.a08?.otra].filter(Boolean).join(", ") || "-"}`,
    `Políticas o riesgos: ${l.a09 === null || !l.a09?.riesgos?.length ? no : `${l.a09.riesgos.join(", ")}${l.a09.detalle ? ` (${l.a09.detalle})` : ""}`}`,
  ].join("\n");
}

// ─── 1. Adaptación ───────────────────────────────────────────────────────────

/** Valores sin IA, desde el levantamiento. También son el respaldo si la IA falla. */
export function adaptacionDeterminista(base: Instrumento, l: Levantamiento): Adaptacion {
  const tareas = l.a05?.tareas?.filter(Boolean) ?? [];
  const herramientas = l.a06?.herramientas?.filter(Boolean) ?? [];
  const sensible = l.a09?.riesgos?.includes("Información sensible") ? "información sensible de clientes o personas" : "datos personales o confidenciales";
  const t0 = tareas[0] || "una tarea habitual de tu área";
  const valores: Record<string, string> = {
    "[tarea]": t0,
    "[tarea recurrente]": tareas[1] || tareas[0] || "una tarea que repites cada semana",
    "[tarea prioritaria]": t0,
    "[herramienta]": herramientas.length === 1 ? herramientas[0] : "La herramienta de IA que usas",
    "[proceso]": tareas[2] || tareas[0] || "un proceso de tu área",
    "[caso]": t0,
    "[dato sensible]": sensible,
    "[decisión relevante]": "una decisión que afecta a clientes o a tu equipo",
  };
  for (const c of corchetesDe(base)) if (!(c in valores) && c !== "[cliente]") valores[c] = "";
  return {
    valores,
    enunciados: {},
    opcionesContexto: opcionesContexto(l),
    origen: Object.fromEntries(base.items.map((i) => [i.id, "plantilla" as const])),
  };
}

/** Listas de opciones de contexto que salen del levantamiento (P1, P3, P5). */
export function opcionesContexto(l: Levantamiento): Record<string, string[]> {
  const herramientas = l.a06?.herramientas?.filter(Boolean) ?? [];
  return {
    P1: (l.a04?.roles ?? []).filter(Boolean),
    // Sin herramientas informadas no se nombra ninguna marca: categorías agnósticas.
    P3: herramientas.length ? herramientas : ["Asistentes de chat de IA", "IA integrada en herramientas de oficina", "IA integrada en sistemas de la empresa"],
    P5: [...(l.a08?.competencias ?? []), ...(l.a05?.tareas ?? []).map((t) => `Aplicarla a: ${t}`)].filter(Boolean).slice(0, 6),
  };
}

const SISTEMA_ADAPTAR = `Contextualizas un diagnóstico de competencias en IA generativa para los participantes de un programa de formación en una empresa chilena.

Reglas estrictas:
- Solo cambias el CONTEXTO: el valor de los campos entre corchetes y, si aporta, el escenario del enunciado. La competencia evaluada, la dificultad y la pregunta se mantienen.
- Las alternativas de respuesta NO cambian y no las ves todas: tu enunciado debe seguir siendo respondible con las mismas alternativas. Si dudas, no reescribas el enunciado: deja solo los valores.
- No inventes herramientas, accesos ni restricciones. Si el levantamiento dice "NO DEFINIDO", usa formulaciones agnósticas ("la herramienta de IA que usas").
- Usa tareas reales del rol y la industria informados. Concreto y breve.
- Español de Chile neutro, tuteo, sin jerga. Enunciados de máximo 30 palabras, que terminen en pregunta.
- Nunca incluyas la respuesta ni pistas sobre ella.
Responde JSON: {"valores": {"[campo]": "texto"}, "enunciados": {"P6": "texto"}}. Incluye en "valores" TODOS los campos pedidos.`;

export async function adaptar(base: Instrumento, l: Levantamiento): Promise<{ adaptacion: Adaptacion; uso: UsoModelo | null; error?: string }> {
  const respaldo = adaptacionDeterminista(base, l);
  const c = cliente();
  if (!c) return { adaptacion: respaldo, uso: null, error: "Sin OPENAI_API_KEY: se usaron valores del levantamiento." };

  const campos = corchetesDe(base).filter((x) => x !== "[cliente]");
  const items = base.items.map((i) => `${i.id}: ${i.enunciado}`).join("\n");
  try {
    const r = await c.chat.completions.create({
      model: MODELO,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SISTEMA_ADAPTAR },
        {
          role: "user",
          content: `Levantamiento comercial:\n${resumenLevantamiento(l)}\n\nCampos a completar: ${campos.join(", ")}\n\nEnunciados de la plantilla (sin alternativas):\n${items}`,
        },
      ],
    });
    const uso = medirUso(r.model || MODELO, r.usage);
    const crudo = JSON.parse(r.choices[0]?.message?.content || "{}") as { valores?: unknown; enunciados?: unknown };
    const valores = { ...respaldo.valores };
    if (crudo.valores && typeof crudo.valores === "object") {
      for (const [k, v] of Object.entries(crudo.valores as Record<string, unknown>)) {
        if (campos.includes(k) && typeof v === "string" && v.trim()) valores[k] = v.trim();
      }
    }
    const enunciados: Record<string, string> = {};
    const origen: Adaptacion["origen"] = { ...respaldo.origen };
    if (crudo.enunciados && typeof crudo.enunciados === "object") {
      for (const [k, v] of Object.entries(crudo.enunciados as Record<string, unknown>)) {
        // Solo ítems que existen y textos razonables: lo demás se descarta.
        if (base.items.some((i) => i.id === k) && typeof v === "string" && v.trim().length > 10 && v.length < 400) {
          enunciados[k] = v.trim();
          origen[k] = "ia";
        }
      }
    }
    return { adaptacion: { valores, enunciados, opcionesContexto: respaldo.opcionesContexto, origen }, uso };
  } catch (e) {
    console.error("[diag] adaptar falló", e);
    return { adaptacion: respaldo, uso: null, error: "La IA no respondió: se usaron valores del levantamiento." };
  }
}

// ─── 2. Informe ──────────────────────────────────────────────────────────────

export interface Secciones {
  cliente: { id: string; titulo: string; texto: string }[];
  interno: { id: string; titulo: string; texto: string }[];
}

const SECCIONES_CLIENTE = [
  ["objetivo", "Objetivo del diagnóstico"],
  ["metodologia", "Metodología"],
  ["resultados", "Resultados del grupo"],
  ["brechas", "Brechas y prioridades"],
  ["recomendaciones", "Recomendaciones formativas"],
  ["limitaciones", "Limitaciones del diagnóstico"],
] as const;
const SECCIONES_INTERNO = [
  ["lectura", "Lectura para el equipo de Enovus"],
  ["programa", "Programa propuesto y supuestos"],
] as const;

/** Las cifras que se le pasan al modelo. Sin identificadores de personas. */
export function cifras(l: Levantamiento, ag: Agregado, act: Activacion[], prop: Propuesta, pub: { niveles: { nombre: string; min: number; max: number }[] }) {
  return {
    cliente: l.a01?.empresa,
    objetivo: l.a02?.objetivo,
    profundidad: l.a11?.profundidad,
    invitados: ag.invitados,
    respuestas_completas: ag.completos,
    cobertura_pct: Math.round(ag.cobertura * 100),
    aviso_cobertura: ag.avisoCobertura,
    puntaje_promedio: ag.totalPromedio,
    puntaje_mediana: ag.totalMediana,
    cortes: pub.niveles.map((n) => `${n.nombre} ${n.min}–${n.max}`),
    niveles: ag.niveles.map((n) => ({ nivel: n.nombre, personas: n.n, pct: n.pct })),
    dimensiones: ag.dimensiones.map((d) => ({ dimension: d.nombre, logro_pct: d.pct })),
    alerta_seguridad: { personas: ag.seguridad.n, pct: ag.seguridad.pct },
    declaran_autonomia_alta_y_nivel_inicial_pct: ag.sobredeclaranPct,
    senales_encendidas: act.filter((a) => a.encendida).map((a) => ({ senal: a.regla.senal, cifra: a.motivo, decision: a.regla.decision })),
    senales_apagadas: act.filter((a) => !a.encendida).map((a) => a.regla.senal),
    modulos: prop.modulos.map((m) => ({ modulo: m.nombre, horas: m.horas, objetivos: m.objetivos })),
    horas_recomendadas: prop.horasRecomendadas,
    horas_disponibles: prop.horasDisponibles,
    notas: prop.notas,
  };
}

const SISTEMA_INFORME = `Redactas el informe de un diagnóstico formativo de IA generativa para una empresa de formación (Enovus) y su cliente.

Reglas estrictas:
- Usa SOLO las cifras del JSON. No calcules cifras nuevas, no redondees distinto, no inventes resultados ni causas.
- Cada recomendación se apoya en una señal encendida y menciona la cifra que la originó.
- Si hay aviso de cobertura, dilo en Resultados y en Limitaciones sin suavizarlo.
- No hay nombres de personas ni los menciones. El informe del cliente es agregado.
- Los cortes de nivel son una propuesta para piloto, no validados: dilo en Limitaciones.
- Español de Chile, profesional y claro. Párrafos breves. Sin títulos dentro del texto, sin markdown.
Responde JSON con dos objetos: "cliente" con las claves ${SECCIONES_CLIENTE.map((s) => s[0]).join(", ")}; e "interno" con las claves ${SECCIONES_INTERNO.map((s) => s[0]).join(", ")}. Cada valor es un texto de 1 a 3 párrafos.`;

export function informeDeterminista(c: ReturnType<typeof cifras>): Secciones {
  const enc = c.senales_encendidas;
  const txt: Record<string, string> = {
    objetivo: `Diagnosticar el nivel inicial de los participantes de ${c.cliente ?? "la organización"} en IA generativa para orientar el programa de formación. Objetivo declarado: ${(c.objetivo || "no informado").trim().replace(/\.+$/, "")}.`,
    metodologia: `Instrumento estándar de 10 casos situacionales con una alternativa correcta y opción "No sé", más 5 preguntas de contexto que no suman puntaje. Cada dimensión se calcula como porcentaje de logro y el total es su suma ponderada. Cortes: ${c.cortes.join(", ")}.`,
    resultados: `Respondieron ${c.respuestas_completas} de ${c.invitados} invitados (${c.cobertura_pct} %). Puntaje promedio ${c.puntaje_promedio ?? "-"}, mediana ${c.puntaje_mediana ?? "-"}. Distribución: ${c.niveles.map((n) => `${n.nivel} ${n.pct} %`).join(", ")}.${c.aviso_cobertura ? ` ${c.aviso_cobertura}` : ""}`,
    brechas: `Logro por dimensión: ${c.dimensiones.map((d) => `${d.dimension} ${d.logro_pct} %`).join(", ")}. ${c.alerta_seguridad.pct} % del grupo tiene alerta de seguridad.`,
    recomendaciones: enc.length ? enc.map((s) => `${s.senal} (${s.cifra.trim().replace(/\.+$/, "")}): ${s.decision}`).join(" ") : "Ninguna señal superó su umbral.",
    limitaciones: `Los cortes de nivel y los umbrales de las señales son una propuesta para piloto, no validada. El diagnóstico mide decisiones en casos, no desempeño en el puesto.${c.aviso_cobertura ? ` ${c.aviso_cobertura}` : ""}`,
    lectura: `Señales encendidas: ${enc.map((s) => s.senal).join("; ") || "ninguna"}. ${c.declaran_autonomia_alta_y_nivel_inicial_pct} % declara autonomía alta y queda en nivel inicial.`,
    programa: `Programa de ${c.horas_recomendadas} h recomendadas${c.horas_disponibles !== null && c.horas_disponibles !== undefined ? ` frente a ${c.horas_disponibles} h disponibles` : ""}: ${c.modulos.map((m) => `${m.modulo} (${m.horas} h)`).join(", ") || "sin módulos"}. ${c.notas.join(" ")}`,
  };
  return {
    cliente: SECCIONES_CLIENTE.map(([id, titulo]) => ({ id, titulo, texto: txt[id] })),
    interno: SECCIONES_INTERNO.map(([id, titulo]) => ({ id, titulo, texto: txt[id] })),
  };
}

export async function redactar(c: ReturnType<typeof cifras>): Promise<{ secciones: Secciones; uso: UsoModelo | null; modelo: string; error?: string }> {
  const respaldo = informeDeterminista(c);
  const cl = cliente();
  if (!cl) return { secciones: respaldo, uso: null, modelo: "determinista", error: "Sin OPENAI_API_KEY: informe armado con plantillas." };
  try {
    const r = await cl.chat.completions.create({
      model: MODELO,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SISTEMA_INFORME },
        { role: "user", content: JSON.stringify(c) },
      ],
    });
    const uso = medirUso(r.model || MODELO, r.usage);
    const crudo = JSON.parse(r.choices[0]?.message?.content || "{}") as { cliente?: Record<string, unknown>; interno?: Record<string, unknown> };
    const tomar = (lista: readonly (readonly [string, string])[], obj: Record<string, unknown> | undefined, def: Secciones["cliente"]) =>
      lista.map(([id, titulo]) => {
        const v = obj?.[id];
        return { id, titulo, texto: typeof v === "string" && v.trim() ? v.trim() : def.find((d) => d.id === id)!.texto };
      });
    return {
      secciones: { cliente: tomar(SECCIONES_CLIENTE, crudo.cliente, respaldo.cliente), interno: tomar(SECCIONES_INTERNO, crudo.interno, respaldo.interno) },
      uso,
      modelo: r.model || MODELO,
    };
  } catch (e) {
    console.error("[diag] redactar falló", e);
    return { secciones: respaldo, uso: null, modelo: "determinista", error: "La IA no respondió: informe armado con plantillas." };
  }
}
