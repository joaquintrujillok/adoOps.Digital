// Colún · Personas: tabla nominal con búsqueda, orden y exportación a CSV.

import Link from "next/link";
import { Etiqueta, Seccion, SinResultados } from "@/components/colun/piezas";
import { cuadranteDe } from "@/lib/colun/agregados";
import { DIMENSIONES } from "@/lib/colun/modelo";
import { cargar, COLOR_CUADRANTE, COLOR_NIVEL, conFiltros, type ParamsColun } from "@/lib/colun/pagina";
import { tablaPersonas } from "@/lib/colun/personas";

const COLUMNAS: { id: string; etiqueta: string; num?: boolean }[] = [
  { id: "correo", etiqueta: "Correo" },
  { id: "gerencia", etiqueta: "Gerencia" },
  { id: "total", etiqueta: "Total", num: true },
];

export default async function PersonasColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps, sp, config, uno } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  const q = uno("q");
  const orden = uno("orden") || "total";
  const dir = uno("dir");
  const filas = tablaPersonas(ps, q, orden, dir);
  const extra = { q: q || undefined, orden: uno("orden") || undefined, dir: dir || undefined };
  const exportar = conFiltros("/api/dashboard360/colun/export", sp, extra);

  // Dirección efectiva: la explícita o la de por defecto (puntaje ↓, lo demás ↑).
  const efectiva = (id: string) => (orden === id && dir ? dir : id === "total" ? "desc" : "asc");
  const enlaceOrden = (id: string) => {
    const siguiente = orden === id ? (efectiva(id) === "asc" ? "desc" : "asc") : efectiva(id);
    return conFiltros("/dashboard360/colun/personas", sp, { q: q || undefined, orden: id, dir: siguiente });
  };

  return (
    <Seccion
      titulo="Personas"
      n={filas.length}
      bajada="Haz clic en un correo para ver la ficha individual. El CSV exporta exactamente la tabla filtrada."
      acciones={
        <a href={exportar} className="colun-pildora" download>
          Exportar CSV
        </a>
      }
    >
      <form className="mb-4 flex flex-wrap items-center gap-2" action="/dashboard360/colun/personas">
        {["gerencia", "nivel", "tardios", "orden", "dir"].map((k) =>
          uno(k) ? <input key={k} type="hidden" name={k} value={uno(k)} /> : null,
        )}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Buscar por correo, gerencia o cargo"
          className="colun-campo w-full max-w-[360px]"
        />
        <button type="submit" className="colun-pildora">
          Buscar
        </button>
      </form>
      <div className="overflow-x-auto">
        <table className="colun-tabla">
          <thead>
            <tr>
              {COLUMNAS.map((c) => (
                <th key={c.id} className={c.num ? "colun-num" : ""}>
                  <Link href={enlaceOrden(c.id)} className="hover:text-[var(--colun-rojo)]">
                    {c.etiqueta}
                    {orden === c.id ? (efectiva(c.id) === "asc" ? " ↑" : " ↓") : ""}
                  </Link>
                </th>
              ))}
              <th>Cargo</th>
              <th>Nivel</th>
              {DIMENSIONES.map((d) => (
                <th key={d.id} className="colun-num" title={`${d.nombre} (máx. ${d.max})`}>
                  {d.corto}
                </th>
              ))}
              <th>Productividad</th>
              <th>Diseño</th>
              <th>Cuadrante</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((p) => {
              const cuad = cuadranteDe(p, config.matriz);
              return (
                <tr key={p.id}>
                  <td>
                    <Link
                      href={conFiltros(`/dashboard360/colun/personas/${p.id}`, sp)}
                      className="font-semibold hover:text-[var(--colun-rojo)] hover:underline"
                    >
                      {p.referenteInterno && <span title="Referente interno potencial">★ </span>}
                      {p.correo}
                    </Link>
                    {p.tardio && (
                      <span className="ml-1 text-[11px] text-[var(--d360-muted)]" title="Respondió desde el 11-nov">
                        · tardía
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap">{p.gerencia}</td>
                  <td className="colun-num font-bold">{p.total}</td>
                  <td className="max-w-[200px] truncate" title={p.cargo ?? ""}>
                    {p.cargo ?? "—"}
                  </td>
                  <td>
                    <Etiqueta color={COLOR_NIVEL[p.nivel]}>{p.nivel}</Etiqueta>
                  </td>
                  {DIMENSIONES.map((d) => (
                    <td key={d.id} className="colun-num">
                      {p.dimensiones[d.id]}
                    </td>
                  ))}
                  <td className="whitespace-nowrap text-[12px]">
                    {p.bloqueProductividad === "Recomendado" ? "✓ Recomendado" : "Refuerzo"}
                  </td>
                  <td className="whitespace-nowrap text-[12px]">
                    {p.bloqueDiseno === "Recomendado" ? "✓ Recomendado" : "Refuerzo"}
                  </td>
                  <td>
                    <Etiqueta color={COLOR_CUADRANTE[cuad]}>{cuad}</Etiqueta>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filas.length === 0 && (
          <p className="py-6 text-center text-[13px] text-[var(--d360-muted)]">Nadie calza con «{q}».</p>
        )}
      </div>
    </Seccion>
  );
}
