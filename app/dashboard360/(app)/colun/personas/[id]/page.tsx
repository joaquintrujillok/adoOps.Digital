// Colún · Ficha individual de la línea base.

import Link from "next/link";
import { notFound } from "next/navigation";
import { Etiqueta, Logro, Seccion } from "@/components/colun/piezas";
import { cuadranteDe } from "@/lib/colun/agregados";
import { participante } from "@/lib/colun/datos";
import { BLOQUES, CASOS, COMPONENTES, CRITERIOS_EJERCICIO, CUADRANTES, DIMENSIONES, textoOpcion } from "@/lib/colun/modelo";
import { COLOR_CUADRANTE, COLOR_NIVEL, conFiltros, datosColun, type ParamsColun } from "@/lib/colun/pagina";

const FECHA = new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeStyle: "short", timeZone: "America/Santiago" });

export default async function FichaColun({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<ParamsColun>;
}) {
  const [{ id }, sp, { config }] = await Promise.all([params, searchParams, datosColun()]);
  const ficha = Number.isInteger(Number(id)) ? await participante(Number(id)) : null;
  if (!ficha) notFound();
  const { p, ejercicios } = ficha;
  const cuad = cuadranteDe(p, config.matriz);
  const accion = CUADRANTES.find((c) => c.id === cuad)?.accion;

  const bloquesP = [
    { ...BLOQUES[0], estado: p.bloqueProductividad, brechas: p.brechasProductividad },
    { ...BLOQUES[1], estado: p.bloqueDiseno, brechas: p.brechasDiseno },
  ];
  const ejs = (["ej22", "ej23", "ej24"] as const).map((k, i) => ({
    k,
    nombre: COMPONENTES[i + 1].nombre,
    max: COMPONENTES[i + 1].max,
    criterios: CRITERIOS_EJERCICIO[k],
    puntajes: p[k].criterios,
    total: p[k].total,
    texto: ejercicios?.[k] ?? null,
  }));

  const contexto: [string, string][] = [
    ["Acceso a Gemini (P5)", textoOpcion("acceso_gemini", p.accesoGemini)],
    ["Frecuencia de uso (P6)", textoOpcion("frecuencia", p.frecuencia)],
    ["Autonomía (P8)", textoOpcion("autonomia", p.autonomia)],
    ["Información de su tarea (P11)", textoOpcion("info_tarea", p.infoTarea)],
    ["Disposición a compartir (P25)", textoOpcion("disposicion", p.disposicion)],
  ];
  const listas: [string, string, string[]][] = [
    ["Usos declarados (P7)", "usos", p.usos],
    ["Dificultades (P9)", "barreras", p.barreras],
    ["Intereses (P10)", "intereses", p.intereses],
  ];

  return (
    <div className="space-y-6">
      <Link href={conFiltros("/dashboard360/colun/personas", sp)} className="text-[13px] font-semibold text-[var(--colun-rojo)] hover:underline">
        ← Volver a personas
      </Link>

      <section className="rounded-2xl border border-[var(--d360-border)] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="break-all text-[20px] font-bold">
              {p.referenteInterno && <span title="Referente interno potencial">★ </span>}
              {p.correo}
            </div>
            <div className="mt-1 text-[14px] text-[var(--d360-ink-2)]">
              {p.gerencia} · {p.cargo ?? "sin cargo declarado"}
            </div>
            <div className="mt-1 text-[12px] text-[var(--d360-muted)]">
              Respondió el {FECHA.format(new Date(p.respondidoEn))}
              {p.tardio && (
                <strong className="text-[var(--colun-rojo-oscuro)]"> · desde el 11-nov: su línea base puede no ser limpia</strong>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Etiqueta color={COLOR_NIVEL[p.nivel]}>{p.nivel}</Etiqueta>
              <Etiqueta color={COLOR_CUADRANTE[cuad]}>{cuad}</Etiqueta>
              {p.referenteInterno && <Etiqueta color="var(--colun-cafe)">Referente interno potencial</Etiqueta>}
            </div>
            {accion && <p className="mt-3 max-w-[60ch] text-[13px] text-[var(--d360-ink-2)]">{accion}</p>}
          </div>
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--d360-muted)]">Puntaje total</div>
            <div className="text-[56px] font-bold leading-none tabular-nums" style={{ color: COLOR_NIVEL[p.nivel] }}>
              {p.total}
            </div>
            <div className="text-[12px] text-[var(--d360-muted)]">de 100</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Seccion titulo="Dimensiones frente a su máximo">
          <div className="space-y-4">
            {DIMENSIONES.map((d) => (
              <Logro key={d.id} etiqueta={d.nombre} valor={p.dimensiones[d.id]} max={d.max} />
            ))}
          </div>
        </Seccion>

        <Seccion titulo="Preparación por bloque">
          <div className="space-y-4">
            {bloquesP.map((b) => (
              <div key={b.id} className="rounded-xl bg-[var(--colun-crema)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-bold">{b.nombre}</span>
                  <Etiqueta color={b.estado === "Recomendado" ? "var(--colun-verde)" : "var(--colun-rojo)"}>{b.estado}</Etiqueta>
                </div>
                {b.brechas.length > 0 && (
                  <ul className="mt-2 list-disc pl-5 text-[12px] text-[var(--d360-ink-2)]">
                    {b.brechas.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </Seccion>
      </div>

      <Seccion titulo={`Casos situacionales · ${p.casosTotal} de 50`}>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {CASOS.map((c) => {
            const ok = (p.casos[c.p] ?? 0) > 0;
            return (
              <div key={c.p} className="flex items-start gap-3 rounded-xl border border-[var(--d360-border)] p-3 text-[13px]">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white"
                  style={{ background: ok ? "var(--colun-verde)" : "var(--colun-rojo)" }}
                  aria-label={ok ? "Correcta" : "Incorrecta o No lo sé"}
                >
                  {ok ? "✓" : "✗"}
                </span>
                <div>
                  <div className="font-semibold">Pregunta {c.p.slice(1)}</div>
                  <div className="text-[12px] text-[var(--d360-ink-2)]">{c.criterio}</div>
                </div>
              </div>
            );
          })}
        </div>
      </Seccion>

      <Seccion
        titulo="Ejercicios de aplicación"
        bajada={config.preliminar ? "Corrección preliminar asistida por IA con la rúbrica (0, 2, 3 o 5 por criterio), pendiente de auditoría." : undefined}
      >
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {ejs.map((e) => (
            <div key={e.k} className="rounded-xl border border-[var(--d360-border)] p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-bold">{e.nombre}</span>
                <span className="text-[18px] font-bold tabular-nums">
                  {e.total}
                  <span className="text-[12px] text-[var(--d360-muted)]"> / {e.max}</span>
                </span>
              </div>
              <ul className="mt-3 space-y-2">
                {e.criterios.map((cr, i) => (
                  <li key={cr} className="flex items-start justify-between gap-3 text-[12px]">
                    <span className="text-[var(--d360-ink-2)]">{cr}</span>
                    <span className="flex gap-0.5" aria-label={`${e.puntajes[i]} de 5`}>
                      {[0, 2, 3, 5].map((v) => (
                        <span
                          key={v}
                          className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold"
                          style={
                            e.puntajes[i] === v
                              ? { background: v >= 3 ? "var(--colun-verde)" : v === 2 ? "var(--colun-ambar)" : "var(--colun-rojo)", color: "#fff" }
                              : { background: "#f1ece6", color: "#a39a91" }
                          }
                        >
                          {v}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              {e.texto && (
                <details className="mt-3 text-[12px]">
                  <summary className="cursor-pointer font-semibold text-[var(--colun-rojo)]">Ver respuesta</summary>
                  <p className="mt-2 whitespace-pre-wrap rounded-lg bg-[var(--colun-crema)] p-3 leading-relaxed text-[var(--d360-ink-2)]">
                    {e.texto}
                  </p>
                </details>
              )}
            </div>
          ))}
        </div>
      </Seccion>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Seccion titulo="Contexto de adopción">
          <dl className="space-y-2 text-[13px]">
            {contexto.map(([k, v]) => (
              <div key={k} className="grid grid-cols-1 gap-x-3 sm:grid-cols-[200px_1fr]">
                <dt className="text-[var(--d360-muted)]">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
            {listas.map(([k, campo, ls]) => (
              <div key={k} className="grid grid-cols-1 gap-x-3 sm:grid-cols-[200px_1fr]">
                <dt className="text-[var(--d360-muted)]">{k}</dt>
                <dd>
                  {ls.length ? (
                    <ul className="list-disc pl-4">
                      {ls.map((l) => (
                        <li key={l}>{textoOpcion(campo as "usos", l)}</li>
                      ))}
                    </ul>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </Seccion>
        <Seccion titulo="Tarea que quiere mejorar (P26)">
          <p className="whitespace-pre-wrap text-[14px] leading-relaxed">
            {p.tareaReal?.trim() || <span className="text-[var(--d360-muted)]">No declaró una tarea.</span>}
          </p>
        </Seccion>
      </div>
    </div>
  );
}
