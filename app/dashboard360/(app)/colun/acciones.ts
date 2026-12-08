"use server";

// Colún · ajustes del tablero. Cada acción vuelve a pedir la sesión: el proxy
// solo evita el parpadeo, no autoriza.
//
// Los umbrales de la matriz y el aviso "preliminar" cambian lo que ve Colún:
// solo admin o gerente los tocan, y cada cambio queda en colun_config_log.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/dashboard360/auth.actions";
import { puedePublicar } from "@/lib/dashboard360/session";
import { guardarClasificacion, guardarConfig, guardarRevision } from "@/lib/colun/datos";
import { CRITERIOS_EJERCICIO, type CriteriosEjercicios } from "@/lib/colun/modelo";

const LETRAS_P11 = ["A", "B", "C", "D", "E"];

async function requireEditor() {
  const s = await requireSession();
  if (!puedePublicar(s)) throw new Error("Cambiar la configuración del tablero requiere rol de admin o gerente.");
  return s.nombre || s.username;
}

export async function guardarMatriz(formData: FormData) {
  const por = await requireEditor();
  const umbral = Number(formData.get("umbral"));
  if (!Number.isInteger(umbral) || umbral < 0 || umbral > 100) {
    throw new Error("El umbral de competencia debe ser un entero entre 0 y 100");
  }
  const oportunidad = formData.getAll("oportunidad").map(String).filter((l) => LETRAS_P11.includes(l));
  await guardarConfig("matriz", { umbralCompetencia: umbral, oportunidad }, por);
  revalidatePath("/dashboard360/colun", "layout");
}

export async function restablecerMatriz() {
  const por = await requireEditor();
  await guardarConfig("matriz", { umbralCompetencia: 60, oportunidad: ["A", "B", "C"] }, por);
  revalidatePath("/dashboard360/colun", "layout");
}

/** Quita o vuelve a poner el aviso "Preliminar" de la corrección 22–24. */
export async function fijarPreliminar(formData: FormData) {
  const por = await requireEditor();
  await guardarConfig("preliminar", formData.get("preliminar") === "si", por);
  revalidatePath("/dashboard360/colun", "layout");
}

/** Revisión humana de los ejercicios 22–24 de la línea base. */
export async function revisarEjercicios(formData: FormData) {
  const s = await requireSession();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) throw new Error("Id inválido.");
  const c = {} as CriteriosEjercicios;
  for (const k of Object.keys(CRITERIOS_EJERCICIO) as (keyof CriteriosEjercicios)[]) {
    const vals = CRITERIOS_EJERCICIO[k].map((_, i) => formData.get(`${k}_${i}`));
    if (vals.some((v) => v === null || v === "")) redirect(`/dashboard360/colun/personas/${id}?error=incompleta#revision`);
    c[k] = vals.map(Number);
  }
  const nota = String(formData.get("nota") ?? "").trim().slice(0, 1000) || null;
  await guardarRevision(id, c, s.nombre || s.username, nota);
  revalidatePath("/dashboard360/colun", "layout");
  const siguiente = Number(formData.get("siguiente"));
  redirect(
    Number.isInteger(siguiente) && siguiente > 0
      ? `/dashboard360/colun/personas/${siguiente}?revisada=${id}#revision`
      : `/dashboard360/colun/personas/${id}?guardado=1#revision`,
  );
}

/** Clasificación editable de una tarea del portafolio de oportunidades. */
export async function clasificarOportunidad(formData: FormData) {
  const s = await requireSession();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) throw new Error("Id inválido.");
  const entrada: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") entrada[k] = v;
  await guardarClasificacion(id, entrada, s.nombre || s.username);
  revalidatePath("/dashboard360/colun/oportunidades");
}
