"use server";

// Colún · acciones de la corrección de la evaluación de salida. Cada una pide
// sesión: se llaman desde el tablero, nunca desde el formulario público.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/dashboard360/auth.actions";
import { puedePublicar } from "@/lib/dashboard360/session";
import { guardarCorreccion, guardarSugerencia, salidaPorId, sinPropuestaIA, vincularSalida } from "@/lib/colun/salida-datos";
import { EJERCICIOS_SALIDA, type EjercicioId } from "@/lib/colun/salida";
import { sugerirPuntajes } from "@/lib/colun/sugerir";

const ruta = (id: number) => `/dashboard360/colun/salida/${id}`;

export async function corregir(formData: FormData) {
  const s = await requireSession();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) throw new Error("Id inválido.");
  const puntajes: Partial<Record<EjercicioId, number[]>> = {};
  for (const e of EJERCICIOS_SALIDA) {
    const vals = e.criterios.map((_, i) => formData.get(`${e.id}_${i}`));
    // Un ejercicio a medio marcar no se guarda: queda pendiente, no en cero.
    if (vals.every((v) => v !== null && v !== "")) puntajes[e.id] = vals.map(Number);
  }
  await guardarCorreccion(id, puntajes, s.nombre || s.username);
  revalidatePath("/dashboard360/colun/salida", "layout");
  redirect(`${ruta(id)}?guardado=1`);
}

export async function sugerir(formData: FormData) {
  await requireSession();
  const id = Number(formData.get("id"));
  const fila = Number.isInteger(id) ? await salidaPorId(id) : null;
  if (!fila) throw new Error("No existe esa respuesta.");
  const r = await sugerirPuntajes(fila.respuestas);
  if (!r.ok) redirect(`${ruta(id)}?error=${encodeURIComponent(r.error)}`);
  await guardarSugerencia(id, r.valor);
  revalidatePath(ruta(id));
  redirect(`${ruta(id)}?sugerido=1`);
}

async function requireEditor() {
  const s = await requireSession();
  if (!puedePublicar(s)) throw new Error("Esta acción requiere rol de admin o gerente.");
  return s;
}

/**
 * Propuesta de la IA para todas las enviadas que no la tienen. Va por tandas
 * (`TANDA` por clic, `PARALELO` a la vez) para no pasar el tiempo máximo de la
 * función; cada propuesta se guarda apenas llega, así que un corte no pierde
 * las ya hechas. Las propuestas cuentan como preliminares, no como corrección.
 */
const TANDA = 12;
const PARALELO = 4;
export async function precorregirTodas() {
  await requireEditor();
  const cola = (await sinPropuestaIA()).slice(0, TANDA);
  let hechas = 0;
  let fallas = 0;
  for (let i = 0; i < cola.length; i += PARALELO) {
    await Promise.all(
      cola.slice(i, i + PARALELO).map(async (f) => {
        const r = await sugerirPuntajes(f.respuestas);
        if (!r.ok) {
          fallas++;
          return;
        }
        await guardarSugerencia(f.id, r.valor);
        hechas++;
      }),
    );
  }
  revalidatePath("/dashboard360/colun", "layout");
  redirect(`/dashboard360/colun/salida?precorregidas=${hechas}&fallas=${fallas}`);
}

export async function vincular(formData: FormData) {
  await requireEditor();
  const id = Number(formData.get("id"));
  const crudo = formData.get("participante");
  const participanteId = crudo === "" || crudo === null ? null : Number(crudo);
  if (!Number.isInteger(id) || (participanteId !== null && !Number.isInteger(participanteId))) throw new Error("Datos inválidos.");
  await vincularSalida(id, participanteId);
  revalidatePath("/dashboard360/colun", "layout");
  redirect(`${ruta(id)}?${participanteId === null ? "desvinculada" : "vinculada"}=1`);
}
