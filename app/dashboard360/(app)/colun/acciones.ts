"use server";

// Colún · ajustes del tablero. Cada acción vuelve a pedir la sesión: el proxy
// solo evita el parpadeo, no autoriza.

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/dashboard360/auth.actions";
import { guardarConfig } from "@/lib/colun/datos";

const LETRAS_P11 = ["A", "B", "C", "D", "E"];

export async function guardarMatriz(formData: FormData) {
  await requireSession();
  const umbral = Number(formData.get("umbral"));
  if (!Number.isInteger(umbral) || umbral < 0 || umbral > 100) {
    throw new Error("El umbral de competencia debe ser un entero entre 0 y 100");
  }
  const oportunidad = formData.getAll("oportunidad").map(String).filter((l) => LETRAS_P11.includes(l));
  await guardarConfig("matriz", { umbralCompetencia: umbral, oportunidad });
  revalidatePath("/dashboard360/colun", "layout");
}

export async function restablecerMatriz() {
  await requireSession();
  await guardarConfig("matriz", { umbralCompetencia: 60, oportunidad: ["A", "B", "C"] });
  revalidatePath("/dashboard360/colun", "layout");
}

/** Quita o vuelve a poner el aviso "Preliminar" de la corrección 22–24. */
export async function fijarPreliminar(formData: FormData) {
  await requireSession();
  await guardarConfig("preliminar", formData.get("preliminar") === "si");
  revalidatePath("/dashboard360/colun", "layout");
}
