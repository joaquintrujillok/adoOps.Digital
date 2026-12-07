"use server";

// Colún · acciones de la corrección de la evaluación de salida. Cada una pide
// sesión: se llaman desde el tablero, nunca desde el formulario público.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/dashboard360/auth.actions";
import { guardarCorreccion, guardarSugerencia, salidaPorId } from "@/lib/colun/salida-datos";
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
