"use client";

// Pestañas y filtros globales del tablero Colún. Los filtros viven en la URL:
// así una vista filtrada se puede compartir y sobrevive al cambiar de pestaña.

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const BASE = "/dashboard360/colun";

const PESTANAS = [
  { href: BASE, etiqueta: "Resumen" },
  { href: `${BASE}/gerencias`, etiqueta: "Gerencias" },
  { href: `${BASE}/bloques`, etiqueta: "Preparación por bloque" },
  { href: `${BASE}/adopcion`, etiqueta: "Adopción" },
  { href: `${BASE}/matriz`, etiqueta: "Matriz de continuidad" },
  { href: `${BASE}/personas`, etiqueta: "Personas" },
  { href: `${BASE}/oportunidades`, etiqueta: "Banco de oportunidades" },
  { href: `${BASE}/salida`, etiqueta: "Evaluación de salida" },
];

const NIVELES = ["Inicial", "En desarrollo", "Aplicado", "Consolidado"];
const GLOBALES = ["gerencia", "nivel", "tardios"];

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

  const activa = (href: string) =>
    href === BASE ? ruta === BASE : ruta === href || ruta.startsWith(`${href}/`);

  const hayFiltro = GLOBALES.some((k) => params.get(k));
  // La evaluación de salida no se filtra por la línea base: sin barra de filtros.
  const conFiltros = !ruta.startsWith(`${BASE}/salida`);

  return (
    <div className="space-y-4">
      <nav className="colun-pestanas" aria-label="Vistas del tablero">
        {PESTANAS.map((p) => (
          <Link key={p.href} href={enlace(p.href)} className="colun-pestana" data-activa={activa(p.href)}>
            {p.etiqueta}
          </Link>
        ))}
      </nav>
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
            className="flex cursor-pointer items-center gap-2 text-[13px]"
            title="37 personas respondieron desde el 11 de noviembre, cuando ya podían haber tenido clases."
          >
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--colun-rojo)]"
              checked={params.get("tardios") === "no"}
              onChange={(e) => fijar("tardios", e.target.checked ? "no" : "")}
            />
            <span className="text-[var(--d360-ink-2)]">Excluir respuestas desde el 11-nov</span>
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
