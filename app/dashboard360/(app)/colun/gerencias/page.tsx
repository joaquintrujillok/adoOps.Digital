// Colún · Resultados por gerencia. "Sin clasificar" va aparte: no se mezcla con
// ninguna gerencia.

import Link from "next/link";
import { Barras, Composicion, Seccion, SinResultados } from "@/components/colun/piezas";
import { pct, porGerencia, promedio } from "@/lib/colun/agregados";
import { DIMENSIONES, NOMBRES_NIVEL, SIN_CLASIFICAR } from "@/lib/colun/modelo";
import { cargar, COLOR_NIVEL, conFiltros, fmt1, fmtPct, type ParamsColun } from "@/lib/colun/pagina";

export default async function GerenciasColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps, sp } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  // De mayor a menor puntaje; "Sin clasificar" siempre al final.
  const filas = porGerencia(ps).sort((a, b) =>
    a.gerencia === SIN_CLASIFICAR ? 1 : b.gerencia === SIN_CLASIFICAR ? -1 : b.promedio - a.promedio,
  );
  const clasificadas = filas.filter((f) => f.gerencia !== SIN_CLASIFICAR);
  const sinClasificar = filas.find((f) => f.gerencia === SIN_CLASIFICAR);
  const general = promedio(ps.map((p) => p.total));

  const fila = (g: (typeof filas)[number]) => (
    <tr key={g.gerencia}>
      <td className="font-semibold">
        <Link
          href={conFiltros("/dashboard360/colun", sp, { gerencia: g.gerencia })}
          className="hover:text-[var(--colun-rojo)] hover:underline"
          title="Ver el resumen solo de esta gerencia"
        >
          {g.gerencia}
        </Link>
      </td>
      <td className="colun-num">
        {g.n}
        {g.n < 10 && (
          <span className="ml-1 rounded bg-[#fbf0dc] px-1 text-[10px] font-bold text-[#7a5208]" title="Menos de 10 personas: leer con cautela">
            n &lt; 10
          </span>
        )}
      </td>
      <td className="colun-num font-semibold">
        {fmt1(g.promedio)}{" "}
        <span className="text-[11px] font-normal text-[var(--d360-muted)]">
          ({g.promedio >= general ? "+" : "−"}
          {fmt1(Math.abs(g.promedio - general))})
        </span>
      </td>
      <td className="colun-num">{fmtPct(pct(g.aplicadoOMas, g.n))}</td>
      <td className="min-w-[180px]">
        <Composicion
          partes={NOMBRES_NIVEL.map((n) => ({ etiqueta: n, n: g.niveles[n], color: COLOR_NIVEL[n] }))}
          alto={12}
          leyenda={false}
        />
      </td>
      {g.dimensiones.map((d) => (
        <td key={d.id} className="colun-num">
          {fmtPct(d.logro)}
        </td>
      ))}
    </tr>
  );

  return (
    <div className="space-y-6">
      <Seccion
        titulo={`${clasificadas[0]?.gerencia ?? "—"} lidera con ${fmt1(clasificadas[0]?.promedio ?? 0)}; el promedio general es ${fmt1(general)}`}
        n={ps.length}
        bajada="Puntaje promedio (0–100), de mayor a menor. La barra café es el promedio general, como referencia. Las gerencias con menos de 10 personas (n < 10) se leen con cautela: un caso mueve mucho el promedio."
      >
        <Barras
          datos={[
            ...clasificadas.map((g) => ({ g, ref: false })),
            { g: { gerencia: "Promedio general", n: ps.length, promedio: general }, ref: true },
            ...(sinClasificar ? [{ g: sinClasificar, ref: false }] : []),
          ]
            .sort((a, b) =>
              a.g.gerencia === SIN_CLASIFICAR ? 1 : b.g.gerencia === SIN_CLASIFICAR ? -1 : b.g.promedio - a.g.promedio,
            )
            .map(({ g, ref }) => ({
              etiqueta: ref ? `— Promedio general (${g.n})` : `${g.gerencia} (${g.n})${g.n < 10 ? " · n < 10" : ""}`,
              valor: g.promedio,
              texto: fmt1(g.promedio),
              color: ref ? "var(--colun-cafe)" : g.gerencia === SIN_CLASIFICAR ? "#c9c2bb" : g.promedio >= 60 ? "var(--colun-verde)" : "var(--colun-celeste)",
            }))}
          anchoEtiqueta={300}
        />
        <p className="mt-3 text-[12px] text-[var(--d360-muted)]">
          Verde: promedio de 60 o más (nivel aplicado). Celeste: bajo 60. Café: promedio general. Gris: sin gerencia clasificada.
        </p>
      </Seccion>

      <Seccion
        titulo="Detalle por gerencia: niveles y dimensiones"
        n={ps.length}
        bajada="Ordenadas por puntaje. Entre paréntesis, la diferencia con el promedio general. Dimensiones como % de su máximo."
      >
        <div className="overflow-x-auto">
          <table className="colun-tabla">
            <thead>
              <tr>
                <th>Gerencia</th>
                <th className="colun-num">n</th>
                <th className="colun-num">Promedio</th>
                <th className="colun-num">≥ Aplicado</th>
                <th>Niveles</th>
                {DIMENSIONES.map((d) => (
                  <th key={d.id} className="colun-num" title={`${d.nombre} (máx. ${d.max})`}>
                    {d.corto}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="bg-[var(--colun-crema)]">
                <td className="font-bold">Promedio general</td>
                <td className="colun-num">{ps.length}</td>
                <td className="colun-num font-bold">{fmt1(general)}</td>
                <td className="colun-num">{fmtPct(pct(ps.filter((p) => p.total >= 60).length, ps.length))}</td>
                <td />
                {DIMENSIONES.map((d) => (
                  <td key={d.id} className="colun-num font-semibold">
                    {fmtPct(pct(promedio(ps.map((p) => p.dimensiones[d.id])), d.max))}
                  </td>
                ))}
              </tr>
              {clasificadas.map(fila)}
              {sinClasificar && (
                <>
                  <tr>
                    <td colSpan={9} className="pt-5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--d360-muted)]">
                      Aparte · sin gerencia clasificada
                    </td>
                  </tr>
                  {fila(sinClasificar)}
                </>
              )}
            </tbody>
          </table>
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--d360-ink-2)]">
          {NOMBRES_NIVEL.map((n) => (
            <li key={n} className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLOR_NIVEL[n] }} />
              {n}
            </li>
          ))}
        </ul>
      </Seccion>
    </div>
  );
}
