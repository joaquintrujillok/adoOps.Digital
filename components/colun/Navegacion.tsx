"use client";

// Pestañas y filtros globales del tablero Colún. Los filtros viven en la URL:
// así una vista filtrada se puede compartir y sobrevive al cambiar de pestaña.

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const BASE = "/dashboard360/colun";

// Orden pedido por Nelson (V2): del hallazgo a la acción, y al final el impacto.
const PESTANAS = [
  { href: BASE, etiqueta: "Resumen ejecutivo" },
  { href: `${BASE}/bloques`, etiqueta: "Competencias y brechas" },
  { href: `${BASE}/adopcion`, etiqueta: "Adopción" },
  { href: `${BASE}/gerencias`, etiqueta: "Gerencias" },
  { href: `${BASE}/talento`, etiqueta: "Talento interno" },
  { href: `${BASE}/oportunidades`, etiqueta: "Portafolio de oportunidades" },
  { href: `${BASE}/matriz`, etiqueta: "Estrategia de continuidad" },
  { href: `${BASE}/contraste`, etiqueta: "Evaluación e impacto", tambien: [`${BASE}/salida`] },
  { href: `${BASE}/personas`, etiqueta: "Personas" },
];

// Dentro de "Evaluación e impacto": el contraste y la corrección de la salida.
const SUBPESTANAS = [
  { href: `${BASE}/contraste`, etiqueta: "Contraste inicial ↔ salida" },
  { href: `${BASE}/salida`, etiqueta: "Evaluación de salida · respuestas y corrección" },
];

const NIVELES = ["Inicial", "En desarrollo", "Aplicado", "Consolidado"];
const GLOBALES = ["gerencia", "nivel", "corte", "tardios"];

export default function Navegacion({ gerencias }: { gerencias: { gerencia: string; n: number }[] }) {
  const ruta = usePathname();
  const router = useRouter();
  const params = useSearchParams();

  const soloGlobales = () => {
    const q = new URLSearchParams();
    for (const k of GLOBALES) {
      const v = params.get(k);
      if (v) q.set(k, v);
    }
    return q;
  };

  const enlace = (href: string) => {
    const s = soloGlobales().toString();
    return s ? `${href}?${s}` : href;
  };

  const fijar = (k: string, v: string) => {
    const q = new URLSearchParams(params.toString());
    if (v) q.set(k, v);
    else q.delete(k);
    // Un filtro nuevo invalida la selección de la vista (cuadrante, página).
    q.delete("c");
    const s = q.toString();
    router.push(s ? `${ruta}?${s}` : ruta);
  };

  // "tardios=no" es el nombre viejo del corte al 11-nov: se reemplaza por "corte".
  const fijarCorte = (v: string) => {
    const q = new URLSearchParams(params.toString());
    q.delete("tardios");
    if (v) q.set("corte", v);
    else q.delete("corte");
    q.delete("c");
    const s = q.toString();
    router.push(s ? `${ruta}?${s}` : ruta);
  };

  const activa = (href: string, tambien: string[] = []) =>
    href === BASE ? ruta === BASE : [href, ...tambien].some((h) => ruta === h || ruta.startsWith(`${h}/`));
  const enEvaluacion = SUBPESTANAS.some((p) => activa(p.href));

  const hayFiltro = GLOBALES.some((k) => params.get(k));
  // La evaluación de salida no se filtra por la línea base: sin barra de filtros.
  const conFiltros = !ruta.startsWith(`${BASE}/salida`);

  return (
    <div className="space-y-4">
      <nav className="colun-pestanas" aria-label="Vistas del tablero">
        {PESTANAS.map((p) => (
          <Link key={p.href} href={enlace(p.href)} className="colun-pestana" data-activa={activa(p.href, p.tambien)}>
            {p.etiqueta}
          </Link>
        ))}
      </nav>
      {enEvaluacion && (
        <nav className="flex flex-wrap gap-2" aria-label="Evaluación e impacto">
          {SUBPESTANAS.map((p) => (
            <Link
              key={p.href}
              href={p.href === `${BASE}/salida` ? p.href : enlace(p.href)}
              className="rounded-full border px-3 py-1 text-[12px] font-semibold"
              style={
                activa(p.href)
                  ? { background: "var(--colun-cafe)", borderColor: "var(--colun-cafe)", color: "#fff" }
                  : { background: "#fff", borderColor: "var(--d360-border)", color: "var(--d360-ink-2)" }
              }
            >
              {p.etiqueta}
            </Link>
          ))}
        </nav>
      )}
      {conFiltros && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--d360-border)] bg-white px-4 py-3">
          <span className="colun-titulo-seccion">Filtros</span>
          <label className="flex min-w-0 max-w-full items-center gap-2 text-[13px]">
            <span className="text-[var(--d360-ink-2)]">Gerencia</span>
            <select
              className="colun-campo min-w-0 max-w-[260px] flex-1"
              value={params.get("gerencia") ?? ""}
              onChange={(e) => fijar("gerencia", e.target.value)}
            >
              <option value="">Todas</option>
              {gerencias.map((g) => (
                <option key={g.gerencia} value={g.gerencia}>
                  {g.gerencia} ({g.n})
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-[13px]">
            <span className="text-[var(--d360-ink-2)]">Nivel</span>
            <select
              className="colun-campo"
              value={params.get("nivel") ?? ""}
              onChange={(e) => fijar("nivel", e.target.value)}
            >
              <option value="">Todos</option>
              {NIVELES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label
            className="flex items-center gap-2 text-[13px]"
            title="Las clases empezaron el 4-nov: quien respondió después pudo haber tenido clases antes de su línea base."
          >
            <span className="text-[var(--d360-ink-2)]">Fecha de respuesta</span>
            <select
              className="colun-campo"
              value={params.get("corte") || (params.get("tardios") === "no" ? "11nov" : "")}
              onChange={(e) => fijarCorte(e.target.value)}
            >
              <option value="">Todas (221)</option>
              <option value="4nov">Antes del 4-nov (117)</option>
              <option value="11nov">Antes del 11-nov (184)</option>
            </select>
          </label>
          {hayFiltro && (
            <button
              type="button"
              className="ml-auto text-[13px] font-semibold text-[var(--colun-rojo)] hover:underline"
              onClick={() => router.push(ruta)}
            >
              Quitar filtros
            </button>
          )}
        </div>
      )}
    </div>
  );
}
