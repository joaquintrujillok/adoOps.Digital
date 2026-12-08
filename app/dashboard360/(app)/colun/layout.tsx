// Colún · IA en acción — armazón del tablero de línea base.
//
// Vive dentro del tablero (sesión de Dashboard360, cuenta adoOps) pero se viste
// con la marca de colun.cl: es lo que se le muestra a la contraparte de
// formación de Colún. Los datos son nominales; nada de esto se prerenderiza.

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Montserrat } from "next/font/google";
import Navegacion from "@/components/colun/Navegacion";
import { gerencias } from "@/lib/colun/agregados";
import { datosColun } from "@/lib/colun/pagina";
import { fijarPreliminar } from "./acciones";
import "./colun.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Colún · IA en acción", robots: { index: false, follow: false } };

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-montserrat",
  display: "swap",
});

export default async function LayoutColun({ children }: { children: React.ReactNode }) {
  const { todos, config, editor } = await datosColun();
  const revisadas = todos.filter((p) => p.revision !== "preliminar").length;
  const segunda = todos.filter((p) => p.revision === "segunda").length;

  return (
    <div className={`colun-root ${montserrat.variable} -mx-5 -my-7 min-h-full rounded-none px-5 py-7 lg:-mx-8 lg:px-8`}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/colun/logo-colun.png" alt="Colún" width={128} height={60} className="h-[52px] w-auto" />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--colun-cafe)]">
              Programa IA en acción · oct–dic 2026
            </div>
            <h1 className="text-[22px] font-bold leading-tight text-[var(--d360-ink)]">
              Diagnóstico inicial · línea base
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="rounded-full bg-white px-3 py-1.5 font-semibold text-[var(--d360-ink-2)] shadow-sm">
            {todos.length} respuestas · 3 nov – 1 dic
          </span>
          <Link
            href="/dashboard360/colun/personas?revision=preliminar"
            className="rounded-full px-3 py-1.5 font-semibold hover:underline"
            style={
              revisadas < todos.length
                ? { background: "#fbf0dc", color: "#7a5208" }
                : { background: "var(--colun-verde-suave)", color: "var(--colun-verde)" }
            }
            title="Ejercicios 22 a 24: precorrección asistida por IA; el equipo evaluador revisa persona por persona."
          >
            Ejercicios: {revisadas} de {todos.length} revisadas{segunda ? ` · ${segunda} con segunda revisión` : ""}
          </Link>
        </div>
      </header>

      <Suspense fallback={<div className="h-[104px]" />}>
        <Navegacion gerencias={gerencias(todos)} />
      </Suspense>

      <div className="mt-6">
        {todos.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center text-[14px] text-[var(--d360-ink-2)]">
            No hay datos cargados. Corre <code>node scripts/colun-seed.mjs</code> con la carpeta de insumos.
          </div>
        ) : (
          children
        )}
      </div>

      <details className="mt-10 rounded-2xl border border-[var(--d360-border)] bg-white p-5 text-[13px] leading-relaxed text-[var(--d360-ink-2)]">
        <summary className="cursor-pointer font-bold text-[var(--colun-verde)]">Cómo leer esto</summary>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>
            Puntaje de 0 a 100: diez casos situacionales (preguntas 12 a 21, 5 puntos cada uno) y tres ejercicios de
            aplicación (22, 23 y 24, que suman 50). Las preguntas de contexto y adopción no suman puntos.
          </li>
          <li>
            Niveles: Inicial 0–39, En desarrollo 40–59, Aplicado 60–79, Consolidado 80–100. El nivel describe el puntaje
            global; las brechas por dimensión se reportan siempre aparte.
          </li>
          <li>
            {config.preliminar ? (
              <strong className="text-[var(--colun-rojo-oscuro)]">Preliminar: </strong>
            ) : null}
            la corrección de los ejercicios 22 a 24 es una precorrección asistida por IA con la rúbrica del instrumento
            (0, 2, 3 o 5 por criterio){config.preliminar ? ", pendiente de auditoría de una muestra por el equipo evaluador." : ", auditada por el equipo evaluador."}
          </li>
          <li>
            Los umbrales son criterios operativos. El instrumento no constituye una escala psicométrica validada ni una
            certificación laboral, y la recomendación por bloque orienta la formación: no es una certificación.
          </li>
          <li>
            Las clases empezaron el 4 de noviembre. 117 personas respondieron antes (el 3-nov); 67 entre el 4 y el 10, y 37
            desde el 11. Quien respondió después del inicio pudo haber tenido clases: el filtro «Fecha de respuesta» permite
            quedarse solo con las respuestas antes del 4-nov o antes del 11-nov.
          </li>
          <li>
            Ejercicios 22 a 24: cada persona aparece como <strong>preliminar</strong> (precorrección IA),{" "}
            <strong>revisada</strong> o <strong>con segunda revisión</strong>. Al revisar, sus puntajes reemplazan a los
            preliminares y se recalculan total, nivel y bloques. Hoy: {revisadas} de {todos.length} revisadas.
          </li>
          <li>Cada gráfico indica su n. Con filtros activos, todas las cifras se recalculan sobre el grupo filtrado.</li>
        </ul>
        {editor && <form action={fijarPreliminar} className="mt-4 flex items-center gap-3 border-t border-[var(--d360-border)] pt-4">
          <input type="hidden" name="preliminar" value={config.preliminar ? "no" : "si"} />
          <span className="text-[12px]">
            Estado de la corrección 22–24: <strong>{config.preliminar ? "preliminar" : "auditada"}</strong>
          </span>
          <button type="submit" className="text-[12px] font-semibold text-[var(--colun-rojo)] hover:underline">
            {config.preliminar ? "Marcar como auditada" : "Volver a marcar como preliminar"}
          </button>
        </form>}
      </details>
    </div>
  );
}
