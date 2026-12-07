// Colún · IA en acción — lecturas de la base.
//
// Solo servidor. Las páginas que llaman esto están detrás de la sesión del
// tablero; la ficha y los textos de los ejercicios se piden por separado para
// que la vista general nunca cargue más de lo que muestra.
//
// Tolerantes a fallos, igual que `lib/cafecito/consultas.ts`: si la tabla no
// existe o la base no responde, se registra con la marca `[colun]` y se
// devuelve vacío, para que una sección nueva no tumbe el build de todo el sitio.

import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { colunConfig, colunParticipantes } from "@/db/schema";
import { desdeInsumo, MATRIZ_POR_DEFECTO, type ConfigMatriz, type Participante } from "./modelo";

function fallo(donde: string, err: unknown) {
  console.error(`[colun] ${donde} — la base no respondió:`, err);
}

type Fila = typeof colunParticipantes.$inferSelect;

function aParticipante(f: Fila): Participante {
  return desdeInsumo(
    {
      id: f.id,
      origenId: f.origenId,
      correo: f.correo,
      respondidoEn: f.respondidoEn.toISOString(),
      tardio: f.tardio,
    },
    f.datos as Record<string, unknown>,
  );
}

export async function listarParticipantes(): Promise<Participante[]> {
  try {
    const filas = await db
      .select({
        id: colunParticipantes.id,
        origenId: colunParticipantes.origenId,
        correo: colunParticipantes.correo,
        respondidoEn: colunParticipantes.respondidoEn,
        tardio: colunParticipantes.tardio,
        datos: colunParticipantes.datos,
      })
      .from(colunParticipantes)
      .orderBy(asc(colunParticipantes.origenId));
    return filas.map((f) => aParticipante(f as Fila));
  } catch (err) {
    fallo("listarParticipantes", err);
    return [];
  }
}

export async function participante(id: number) {
  try {
    const [f] = await db.select().from(colunParticipantes).where(eq(colunParticipantes.id, id)).limit(1);
    if (!f) return null;
    return { p: aParticipante(f), ejercicios: f.ejercicios ?? null };
  } catch (err) {
    fallo("participante", err);
    return null;
  }
}

export interface ConfigColun {
  matriz: ConfigMatriz;
  /** La corrección de 22–24 es precorrección IA sin auditar. */
  preliminar: boolean;
}

export async function leerConfig(): Promise<ConfigColun> {
  const base: ConfigColun = { matriz: MATRIZ_POR_DEFECTO, preliminar: true };
  try {
    const filas = await db.select().from(colunConfig);
    for (const f of filas) {
      if (f.clave === "matriz") base.matriz = { ...MATRIZ_POR_DEFECTO, ...(f.valor as Partial<ConfigMatriz>) };
      if (f.clave === "preliminar") base.preliminar = f.valor !== false;
    }
  } catch (err) {
    fallo("leerConfig", err);
  }
  return base;
}

export async function guardarConfig(clave: "matriz" | "preliminar", valor: unknown) {
  await db
    .insert(colunConfig)
    .values({ clave, valor })
    .onConflictDoUpdate({ target: colunConfig.clave, set: { valor, actualizadoEn: new Date() } });
}
