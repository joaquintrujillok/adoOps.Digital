// Colún · Preparación para los dos bloques del programa.

import { Barras, Composicion, Seccion, SinResultados } from "@/components/colun/piezas";
import { bloques, pct } from "@/lib/colun/agregados";
import { BLOQUES } from "@/lib/colun/modelo";
import { cargar, fmtPct, type ParamsColun } from "@/lib/colun/pagina";

export default async function BloquesColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  const b = bloques(ps);
  const datos = [
    { ...BLOQUES[0], ...b.productividad },
    { ...BLOQUES[1], ...b.diseno },
  ];

  return (
    <div className="space-y-6">
      <p className="max-w-[80ch] text-[13px] leading-relaxed text-[var(--d360-ink-2)]">
        Recomendado: cumple todos los requisitos del bloque. Requiere refuerzo previo: evaluación completa, pero falta uno
        o más requisitos. Es una recomendación formativa, no una certificación; la inscripción y los cupos se resuelven con
        la coordinación. Si califica para diseño, se recomienda que participe también en productividad.
      </p>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {datos.map((d) => (
          <Seccion key={d.id} titulo={d.nombre} n={ps.length} bajada={`Requisitos: ${d.requisitos}`}>
            <div className="mb-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[var(--colun-verde-suave)] p-4">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--colun-verde)]">Recomendado</div>
                <div className="mt-1 text-[30px] font-bold tabular-nums text-[var(--colun-verde)]">{d.recomendado}</div>
                <div className="text-[12px] font-semibold">{fmtPct(pct(d.recomendado, ps.length))}</div>
              </div>
              <div className="rounded-2xl bg-[var(--colun-rojo-suave)] p-4">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--colun-rojo-oscuro)]">
                  Requiere refuerzo previo
                </div>
                <div className="mt-1 text-[30px] font-bold tabular-nums text-[var(--colun-rojo-oscuro)]">{d.refuerzo}</div>
                <div className="text-[12px] font-semibold">{fmtPct(pct(d.refuerzo, ps.length))}</div>
              </div>
            </div>
            <Composicion
              partes={[
                { etiqueta: "Recomendado", n: d.recomendado, color: "var(--colun-verde)" },
                { etiqueta: "Requiere refuerzo previo", n: d.refuerzo, color: "var(--colun-rojo)" },
                ...(d.pendiente ? [{ etiqueta: "Pendiente", n: d.pendiente, color: "#c9c2bb" }] : []),
              ]}
            />
            <h3 className="mb-3 mt-6 text-[13px] font-bold">Brechas más frecuentes entre quienes requieren refuerzo</h3>
            {d.brechas.length ? (
              <Barras
                datos={d.brechas.map((x) => ({
                  etiqueta: x.brecha,
                  valor: x.n,
                  texto: `${x.n} · ${fmtPct(pct(x.n, d.refuerzo))}`,
                }))}
                anchoEtiqueta={240}
              />
            ) : (
              <p className="text-[13px] text-[var(--d360-muted)]">Nadie requiere refuerzo en este grupo.</p>
            )}
            <p className="mt-3 text-[12px] text-[var(--d360-muted)]">
              Una persona puede tener varias brechas: el % es sobre quienes requieren refuerzo ({d.refuerzo}).
            </p>
          </Seccion>
        ))}
      </div>
    </div>
  );
}
