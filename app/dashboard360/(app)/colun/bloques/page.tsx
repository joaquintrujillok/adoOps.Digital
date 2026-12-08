// Colún · Competencias y brechas: niveles, ejercicios y preparación por bloque.

import { Barras, Composicion, Seccion, SinResultados } from "@/components/colun/piezas";
import { bloques, pct, resumen } from "@/lib/colun/agregados";
import { BLOQUES, NIVELES } from "@/lib/colun/modelo";
import { cargar, COLOR_NIVEL, fmt1, fmtPct, type ParamsColun } from "@/lib/colun/pagina";

export default async function BloquesColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  const b = bloques(ps);
  const r = resumen(ps);
  const ejs = r.componentes.slice(1);
  const preliminares = ps.filter((p) => p.revision === "preliminar").length;
  const datos = [
    { ...BLOQUES[0], ...b.productividad },
    { ...BLOQUES[1], ...b.diseno },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Seccion
          titulo={`${fmtPct(pct(r.aplicadoOMas, r.n))} tiene nivel aplicado o superior`}
          n={r.n}
          bajada="Inicial 0–39 · En desarrollo 40–59 · Aplicado 60–79 · Consolidado 80–100."
        >
          <div className="grid grid-cols-4 items-end gap-3" style={{ height: 170 }}>
            {NIVELES.map((nv) => {
              const v = r.niveles[nv.nombre];
              const alto = Math.max((v / Math.max(...Object.values(r.niveles), 1)) * 130, v ? 4 : 0);
              return (
                <div key={nv.nombre} className="flex h-full flex-col items-center justify-end gap-1.5" title={nv.lectura}>
                  <span className="text-[18px] font-bold tabular-nums">{v}</span>
                  <div className="w-full rounded-t-xl" style={{ height: alto, background: COLOR_NIVEL[nv.nombre] }} />
                </div>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-4 gap-3 text-center">
            {NIVELES.map((nv) => (
              <div key={nv.nombre}>
                <div className="text-[13px] font-semibold">{nv.nombre}</div>
                <div className="text-[11px] text-[var(--d360-muted)]">
                  {nv.min}–{nv.max} · {fmtPct(pct(r.niveles[nv.nombre], r.n))}
                </div>
              </div>
            ))}
          </div>
        </Seccion>

        <Seccion
          titulo={`Los ejercicios logran entre ${fmtPct(Math.min(...ejs.map((e) => e.logro)))} y ${fmtPct(Math.max(...ejs.map((e) => e.logro)))} de su máximo`}
          n={r.n}
          bajada={
            preliminares
              ? `Pendiente: ${preliminares} de ${r.n} personas siguen con la precorrección asistida por IA; las cifras cambian a medida que el equipo revisa.`
              : "Todas las personas del grupo tienen los ejercicios revisados por el equipo evaluador."
          }
          acciones={
            preliminares ? (
              <span className="rounded-full bg-[#fbf0dc] px-2.5 py-1 text-[11px] font-bold text-[#7a5208]">Preliminar</span>
            ) : (
              <span className="rounded-full bg-[var(--colun-verde-suave)] px-2.5 py-1 text-[11px] font-bold text-[var(--colun-verde)]">Revisado</span>
            )
          }
        >
          <div className="space-y-4">
            {ejs.map((e) => (
              <div key={e.id}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="font-semibold">{e.nombre}</span>
                  <span className="tabular-nums text-[var(--d360-ink-2)]">
                    {fmt1(e.promedio)} / {e.max} · <strong className="text-[18px] text-[var(--d360-ink)]">{fmtPct(e.logro)}</strong>
                  </span>
                </div>
                <div className="h-4 rounded-full bg-[#f1ece6]">
                  <div
                    className="h-full rounded-full bg-[var(--colun-ambar)]"
                    style={{ width: `${e.logro}%`, opacity: preliminares ? 0.75 : 1 }}
                  />
                </div>
              </div>
            ))}
            <p className="text-[12px] text-[var(--d360-muted)]">
              Como referencia, los casos situacionales logran {fmtPct(r.componentes[0].logro)}.
            </p>
          </div>
        </Seccion>
      </div>

      <h2 className="pt-2 text-[16px] font-bold">
        Preparación por bloque: {b.productividad.recomendado} recomendados para productividad y {b.diseno.recomendado} para diseño
      </h2>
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
