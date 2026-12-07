// Colún · "Sugerir con IA" para los ejercicios 13 a 15 de la evaluación de salida.
//
// Solo servidor y solo desde el tablero. El modelo propone puntajes con la
// misma rúbrica (0, 2, 3 o 5 por criterio) y un motivo breve; la decisión es
// del evaluador, que los revisa y guarda. Nada de lo sugerido cuenta para el
// puntaje hasta que alguien lo guarda como corrección.
//
// Mismo cliente que `lib/crm/narrador.ts`: Z.ai si hay ZAI_API_KEY, si no
// OpenAI. Sin clave, devuelve un error legible en vez de inventar puntajes.

import OpenAI from "openai";
import { PREGUNTA_POR_ID, type Respuestas } from "./instrumento-salida";
import { ANCLAJES, EJERCICIOS_SALIDA, VALORES_RUBRICA, type EjercicioId, type SugerenciaIA } from "./salida";

const usandoZai = () => !!process.env.ZAI_API_KEY;
function modelo(): string {
  if (process.env.COLUN_CORRECTOR_MODEL) return process.env.COLUN_CORRECTOR_MODEL;
  return usandoZai() ? "glm-5.2" : "gpt-4o-mini";
}
function cliente(): OpenAI | null {
  if (usandoZai())
    return new OpenAI({
      apiKey: process.env.ZAI_API_KEY,
      baseURL: process.env.ZAI_BASE_URL || "https://api.z.ai/api/coding/paas/v4",
      timeout: 60_000,
      maxRetries: 1,
    });
  if (process.env.OPENAI_API_KEY) return new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 60_000, maxRetries: 1 });
  return null;
}

const SISTEMA = `Eres un evaluador del programa "IA en acción" de Colún. Corriges respuestas abiertas con una rúbrica fija.
Reglas de la pauta:
- Cada criterio vale exactamente 0, 2, 3 o 5: ${ANCLAJES.map((a) => `${a.valor} = ${a.texto}`).join("; ")}.
- No uses otros valores. No premies extensión, cargo, jerga ni experiencia declarada.
- Una respuesta explícita de desconocimiento ("no sé", "no sabría") vale 0 en todos sus criterios.
- Evalúa solo lo que está escrito.
Responde SOLO con JSON válido, sin texto adicional, con esta forma:
{"ej13":{"criterios":[n,n,n,n],"motivo":"..."},"ej14":{"criterios":[n,n,n,n],"motivo":"..."},"ej15":{"criterios":[n,n],"motivo":"..."}}
El motivo: una o dos frases en español que justifiquen los puntajes, criterio por criterio.`;

function mensaje(r: Respuestas): string {
  return EJERCICIOS_SALIDA.map((e) => {
    const p = PREGUNTA_POR_ID.get(e.p)!;
    const resp = typeof r[e.p] === "string" && (r[e.p] as string).trim() ? (r[e.p] as string) : "(sin respuesta)";
    return `## ${e.id} · pregunta ${p.n}
Enunciado: ${p.enunciado}
Criterios (en este orden):
${e.criterios.map((c, i) => `${i + 1}. ${c}`).join("\n")}
Respuesta de la persona:
"""
${resp}
"""`;
  }).join("\n\n");
}

export async function sugerirPuntajes(r: Respuestas): Promise<{ ok: true; valor: SugerenciaIA } | { ok: false; error: string }> {
  const c = cliente();
  if (!c) return { ok: false, error: "No hay clave de IA configurada (OPENAI_API_KEY o ZAI_API_KEY)." };
  const m = modelo();
  try {
    const out = await c.chat.completions.create({
      model: m,
      messages: [
        { role: "system", content: SISTEMA },
        { role: "user", content: mensaje(r) },
      ],
      temperature: 0,
      max_tokens: 900,
      ...(usandoZai() ? { thinking: { type: "disabled" } } : { response_format: { type: "json_object" } }),
    } as Parameters<typeof c.chat.completions.create>[0]);
    const texto = (out as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "";
    const json = texto.match(/\{[\s\S]*\}/)?.[0];
    if (!json) return { ok: false, error: "La IA no devolvió una propuesta legible. Intenta de nuevo." };
    const d = JSON.parse(json) as Record<string, { criterios?: unknown; motivo?: unknown }>;
    const puntajes: SugerenciaIA["puntajes"] = {};
    const motivos: SugerenciaIA["motivos"] = {};
    for (const e of EJERCICIOS_SALIDA) {
      const x = d[e.id];
      const cr = Array.isArray(x?.criterios) ? x.criterios.map(Number) : [];
      // Un valor fuera de la rúbrica se descarta entero: mejor sin sugerencia
      // que una que el evaluador podría guardar sin ver que está mal.
      if (cr.length === e.criterios.length && cr.every((v) => VALORES_RUBRICA.includes(v))) puntajes[e.id as EjercicioId] = cr;
      if (typeof x?.motivo === "string") motivos[e.id as EjercicioId] = x.motivo.slice(0, 800);
    }
    if (!Object.keys(puntajes).length) return { ok: false, error: "La propuesta de la IA no respetó la rúbrica. Intenta de nuevo." };
    return { ok: true, valor: { puntajes, motivos, modelo: m, en: new Date().toISOString() } };
  } catch (err) {
    console.error("[colun] sugerirPuntajes:", err);
    return { ok: false, error: "La IA no respondió. Intenta de nuevo en un momento." };
  }
}
