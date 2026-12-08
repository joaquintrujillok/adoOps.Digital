// Colún · Ficha individual de la línea base.

import Link from "next/link";
import { notFound } from "next/navigation";
import { Etiqueta, Logro, Seccion } from "@/components/colun/piezas";
import { cuadranteDe } from "@/lib/colun/agregados";
import { participante } from "@/lib/colun/datos";
import {
  BLOQUES,
  CASOS,
  COMPONENTES,
  CRITERIOS_EJERCICIO,
  CUADRANTES,
  DIMENSIONES,
  ESTADOS_REVISION,
  VALORES_RUBRICA,
  textoOpcion,
} from "@/lib/colun/modelo";
import { COLOR_CUADRANTE, COLOR_NIVEL, COLOR_REVISION, conFiltros, datosColun, type ParamsColun } from "@/lib/colun/pagina";
import { revisarEjercicios } from "../../acciones";

const FECHA = new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeStyle: "short", timeZone: "America/Santiago" });

export default async function FichaColun({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<ParamsColun>;
}) {
  const [{ id }, sp, { config, todos }] = await Promise.all([params, searchParams, datosColun()]);
  const ficha = Number.isInteger(Number(id)) ? await participante(Number(id)) : null;
  if (!ficha) notFound();
  const { p, original, revision, ejercicios } = ficha;
  const spx = { guardado: sp.guardado, revisada: sp.revisada, error: sp.error };
  const nombreRevision = ESTADOS_REVISION.find((e) => e.id === p.revision)?.nombre ?? p.revision;
  // Cola de revisión: la siguiente persona preliminar en el orden del insumo.
  const cola = todos.filter((x) => x.revision === "preliminar" && x.id !== p.id);
  const siguiente = cola.find((x) => x.origenId > p.origenId) ?? cola[0];
  const pendientes = todos.filter((x) => x.revision === "preliminar").length;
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
    ia: original[k].criterios,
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
        id="revision"
        titulo="Ejercicios de aplicación · revisión"
        bajada="0 = ausente o inadecuado · 2 = mencionado de forma vaga · 3 = pertinente pero incompleto · 5 = explícito y aplicable. Una respuesta explícita de desconocimiento vale 0. No premiar extensión, cargo, jerga ni experiencia declarada."
        acciones={<Etiqueta color={COLOR_REVISION[p.revision]}>{nombreRevision}</Etiqueta>}
      >
        {spx.guardado && <p className="mb-3 rounded-lg bg-[var(--colun-verde-suave)] p-3 text-[13px] font-semibold text-[var(--colun-verde)]">Revisión guardada. El puntaje, el nivel y los bloques ya están recalculados.</p>}
        {spx.revisada && <p className="mb-3 rounded-lg bg-[var(--colun-verde-suave)] p-3 text-[13px] font-semibold text-[var(--colun-verde)]">Revisión guardada. Esta es la siguiente persona pendiente.</p>}
        {spx.error && <p className="mb-3 rounded-lg bg-[var(--colun-rojo-suave)] p-3 text-[13px] font-semibold text-[var(--colun-rojo-oscuro)]">Marca un puntaje en cada criterio antes de guardar.</p>}
        <p className="mb-4 text-[12px] text-[var(--d360-ink-2)]">
          {revision
            ? <>Revisada por <strong>{revision.revisor}</strong> el {FECHA.format(revision.revisadoEn)}{revision.segundoRevisor && <> · segunda revisión de <strong>{revision.segundoRevisor}</strong> el {FECHA.format(revision.segundaEn!)}</>}. <br />Un borde punteado marca el valor de la precorrección IA cuando difiere del guardado.</>
            : <>Precargado con la precorrección asistida por IA. Al guardar, estos puntajes reemplazan a los preliminares y se recalculan dimensiones, total, nivel y bloques. Si la guarda otra persona después, queda con segunda revisión.</>}
        </p>
        <form action={revisarEjercicios} key={JSON.stringify(revision ?? {})} className="space-y-4">
          <input type="hidden" name="id" value={p.id} />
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
                <details className="mt-3 text-[12px]" open={!!e.texto}>
                  <summary className="cursor-pointer font-semibold text-[var(--colun-rojo)]">Respuesta</summary>
                  <p className="mt-2 max-h-[260px] overflow-y-auto whitespace-pre-wrap rounded-lg bg-[var(--colun-crema)] p-3 leading-relaxed text-[var(--d360-ink-2)]">
                    {e.texto || <span className="text-[var(--d360-muted)]">Sin respuesta.</span>}
                  </p>
                </details>
                <ul className="mt-3 space-y-3">
                  {e.criterios.map((cr, i) => (
                    <li key={cr} className="text-[12px]">
                      <div className="text-[var(--d360-ink-2)]">
                        {i + 1}. {cr}
                      </div>
                      <span className="mt-1 flex gap-1" role="radiogroup" aria-label={cr}>
                        {VALORES_RUBRICA.map((v) => (
                          <label key={v} className="cursor-pointer">
                            <input
                              type="radio"
                              name={`${e.k}_${i}`}
                              value={v}
                              defaultChecked={e.puntajes[i] === v}
                              className="peer sr-only"
                            />
                            <span
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f1ece6] text-[12px] font-bold text-[#a39a91] peer-checked:bg-[var(--colun-rojo)] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--colun-rojo)]"
                              style={revision && e.ia[i] === v && e.puntajes[i] !== v ? { outline: "2px dashed #c9bfb4", outlineOffset: 1 } : undefined}
                              title={e.ia[i] === v ? "Valor de la precorrección IA" : undefined}
                            >
                              {v}
                            </span>
                          </label>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <label className="block text-[12px]">
            <span className="text-[var(--d360-ink-2)]">Nota de la revisión (opcional)</span>
            <textarea name="nota" defaultValue={revision?.nota ?? ""} rows={2} className="colun-campo mt-1 w-full" />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="colun-pildora">
              Guardar revisión
            </button>
            {siguiente && (
              <button type="submit" name="siguiente" value={siguiente.id} className="text-[13px] font-semibold text-[var(--colun-rojo)] hover:underline">
                Guardar y pasar a la siguiente pendiente →
              </button>
            )}
            <span className="text-[12px] text-[var(--d360-muted)]">
              {pendientes} de {todos.length} siguen preliminares.
            </span>
          </div>
        </form>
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
