// Colún · Matriz de continuidad: ¿qué sigue después del programa?
//
// Competencia (puntaje total) × oportunidad identificada (pregunta 11). Los
// umbrales son una propuesta que Nelson debe validar: se ven y se ajustan acá.

import Link from "next/link";
import { Etiqueta, Seccion, SinResultados } from "@/components/colun/piezas";
import { matriz, pct } from "@/lib/colun/agregados";
import { CUADRANTES, OPCIONES, type Cuadrante } from "@/lib/colun/modelo";
import { cargar, COLOR_CUADRANTE, COLOR_NIVEL, conFiltros, fmtPct, type ParamsColun } from "@/lib/colun/pagina";
import { guardarMatriz, restablecerMatriz } from "../acciones";

// Disposición en la cuadrícula: arriba competencia alta, a la derecha con oportunidad.
const ORDEN: Cuadrante[] = ["Movilizar talento", "Activar proyecto", "Alfabetizar", "Desarrollar capacidades"];

export default async function MatrizColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps, sp, config, uno } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  const cfg = config.matriz;
  const m = matriz(ps, cfg);
  const elegido = CUADRANTES.find((c) => c.id === uno("c"))?.id;
  const sel = m.find((c) => c.id === elegido);
  const totalRef = m.reduce((a, c) => a + c.referentes, 0);

  return (
    <div className="space-y-6">
      <Seccion
        titulo="Matriz de continuidad"
        n={ps.length}
        bajada={
          <>
            Competencia alta = puntaje total ≥ <strong>{cfg.umbralCompetencia}</strong>. Oportunidad identificada = pregunta 11
            con respuesta <strong>{cfg.oportunidad.join(", ") || "ninguna"}</strong>. Haz clic en un cuadrante para ver a sus
            personas. ★ = referente interno potencial ({totalRef} en total).
          </>
        }
      >
        <div className="grid grid-cols-[28px_1fr] gap-3">
          <div className="flex items-center justify-center">
            <span className="-rotate-90 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--d360-muted)]">
              Competencia →
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ORDEN.map((id) => {
              const c = m.find((x) => x.id === id)!;
              return (
                <Link
                  key={c.id}
                  href={conFiltros("/dashboard360/colun/matriz", sp, { c: elegido === c.id ? undefined : c.id })}
                  scroll={false}
                  className="colun-cuadrante"
                  data-activo={elegido === c.id}
                  style={{ background: COLOR_CUADRANTE[c.id] }}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[16px] font-bold">{c.id}</span>
                    <span className="text-[11px] font-semibold uppercase tracking-wide opacity-85">
                      {c.competencia ? "Competencia alta" : "Competencia en desarrollo"} ·{" "}
                      {c.oportunidad ? "con oportunidad" : "sin oportunidad"}
                    </span>
                  </div>
                  <div className="mt-3 flex items-end gap-3">
                    <span className="text-[44px] font-bold leading-none tabular-nums">{c.n}</span>
                    <span className="pb-1 text-[14px] font-semibold opacity-90">
                      {fmtPct(pct(c.n, ps.length))} · ★ {c.referentes}
                    </span>
                  </div>
                  <p className="mt-3 text-[13px] leading-snug opacity-95">{c.accion}</p>
                </Link>
              );
            })}
          </div>
          <div />
          <div className="text-center text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--d360-muted)]">
            Oportunidad identificada →
          </div>
        </div>
      </Seccion>

      {sel && (
        <Seccion titulo={`${sel.id} · personas`} n={sel.n} bajada={sel.accion}>
          <div className="overflow-x-auto">
            <table className="colun-tabla">
              <thead>
                <tr>
                  <th>Correo</th>
                  <th>Gerencia</th>
                  <th>Cargo</th>
                  <th className="colun-num">Total</th>
                  <th>Nivel</th>
                  <th>Información de su tarea (P11)</th>
                </tr>
              </thead>
              <tbody>
                {[...sel.personas]
                  .sort((a, b) => Number(b.referenteInterno) - Number(a.referenteInterno) || b.total - a.total)
                  .map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link
                          href={conFiltros(`/dashboard360/colun/personas/${p.id}`, sp)}
                          className="font-semibold hover:text-[var(--colun-rojo)] hover:underline"
                        >
                          {p.referenteInterno && <span title="Referente interno potencial">★ </span>}
                          {p.correo}
                        </Link>
                      </td>
                      <td>{p.gerencia}</td>
                      <td className="max-w-[220px] truncate" title={p.cargo ?? ""}>
                        {p.cargo ?? "—"}
                      </td>
                      <td className="colun-num font-semibold">{p.total}</td>
                      <td>
                        <Etiqueta color={COLOR_NIVEL[p.nivel]}>{p.nivel}</Etiqueta>
                      </td>
                      <td className="text-[12px]">{(OPCIONES.info_tarea as Record<string, string>)[p.infoTarea] ?? "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Seccion>
      )}

      <Seccion
        titulo="Umbrales de la matriz · propuesta por validar"
        bajada="Cambiarlos recalcula los cuadrantes en todo el tablero para todos los que lo miran. Los valores originales son 60 y A, B o C."
      >
        <form action={guardarMatriz} className="flex flex-wrap items-end gap-5 text-[13px]">
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Competencia alta desde (puntaje total)</span>
            <input
              type="number"
              name="umbral"
              min={0}
              max={100}
              defaultValue={cfg.umbralCompetencia}
              className="colun-campo w-28"
            />
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 font-semibold">Cuenta como oportunidad (pregunta 11)</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {Object.entries(OPCIONES.info_tarea).map(([l, t]) => (
                <label key={l} className="flex items-center gap-1.5" title={t}>
                  <input
                    type="checkbox"
                    name="oportunidad"
                    value={l}
                    defaultChecked={cfg.oportunidad.includes(l)}
                    className="accent-[var(--colun-rojo)]"
                  />
                  {l}. {t}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <button type="submit" className="colun-pildora">
              Guardar umbrales
            </button>
          </div>
        </form>
        <form action={restablecerMatriz} className="mt-3">
          <button type="submit" className="text-[12px] font-semibold text-[var(--colun-rojo)] hover:underline">
            Volver a 60 y A, B, C
          </button>
        </form>
      </Seccion>
    </div>
  );
}
