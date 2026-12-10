// Colún · Ficha de una evaluación de salida y corrección de los ejercicios 13–15.
//
// El evaluador ve la respuesta, los criterios de la rúbrica y marca 0, 2, 3 o 5
// por criterio. "Sugerir con IA" precarga una propuesta con la misma rúbrica:
// mientras nadie guarde una corrección, esa propuesta cuenta como preliminar.

import Link from "next/link";
import { notFound } from "next/navigation";
import { Etiqueta, Logro, Seccion } from "@/components/colun/piezas";
import { candidatosPareja } from "@/lib/colun/contraste";
import { DIMENSIONES } from "@/lib/colun/modelo";
import { COLOR_NIVEL, datosColun } from "@/lib/colun/pagina";
import { PREGUNTAS, textoTiempos, type Pregunta, type Respuesta, type Tiempos } from "@/lib/colun/instrumento-salida";
import { ANCLAJES, CASOS_SALIDA, EJERCICIOS_SALIDA, puntuar } from "@/lib/colun/salida";
import { listarSalida, salidaPorId } from "@/lib/colun/salida-datos";
import { participante } from "@/lib/colun/datos";
import { corregir, sugerir, vincular } from "../acciones";

const FECHA = new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeStyle: "short", timeZone: "America/Santiago" });

function legible(p: Pregunta, v: Respuesta | undefined): string {
  if (v === undefined || v === "") return "—";
  const txt = (x: string) => {
    const o = p.opciones?.find((o) => o.valor === x);
    return o ? `${o.marca ? `${o.marca}. ` : ""}${o.texto}` : x;
  };
  if (p.tipo === "unica") return txt(v as string);
  if (p.tipo === "casillas") return (v as string[]).map(txt).join(" · ");
  if (p.tipo === "cuadricula")
    return p.filas!.map((f) => `${f.texto}: ${txt((v as Record<string, string>)[f.id])}`).join("\n");
  if (p.tipo === "tiempos") return textoTiempos(v as Tiempos);
  return String(v);
}

export default async function FichaSalida({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [{ todos, editor }, { id }, sp] = await Promise.all([datosColun(), params, searchParams]);
  const f = Number.isInteger(Number(id)) ? await salidaPorId(Number(id)) : null;
  if (!f) notFound();
  const s = puntuar(f.respuestas, f.correccion, f.sugerencia);
  const candidatos =
    f.participanteId === null && editor
      ? candidatosPareja(
          f.correo,
          todos,
          new Set((await listarSalida()).map((x) => x.participanteId).filter((x): x is number => x !== null)),
        )
      : [];
  const base = f.participanteId !== null ? (await participante(f.participanteId))?.p ?? null : null;
  const filasComparacion = base
    ? [
        { etiqueta: "Puntaje total", max: 100, antes: base.total, despues: s.total },
        ...DIMENSIONES.map((d) => ({ etiqueta: d.nombre, max: d.max, antes: base.dimensiones[d.id], despues: s.dimensiones[d.id] })),
        { etiqueta: "Casos situacionales", max: 50, antes: base.casosTotal, despues: s.casosTotal },
        ...EJERCICIOS_SALIDA.map((e) => ({
          etiqueta: `${e.nombre} (inicial: ej. ${e.inicial.slice(2)})`,
          max: e.max,
          antes: base[e.inicial].total,
          despues: s.ejercicios[e.id],
        })),
      ]
    : [];
  const r = f.respuestas;
  const sug = f.sugerencia;

  return (
    <div className="space-y-6">
      <Link href="/dashboard360/colun/salida" className="text-[13px] font-semibold text-[var(--colun-rojo)] hover:underline">
        ← Volver a evaluación de salida
      </Link>

      <section className="rounded-2xl border border-[var(--d360-border)] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="break-all text-[20px] font-bold">{f.correo}</div>
            <div className="mt-1 text-[12px] text-[var(--d360-muted)]">
              {f.estado === "completa" && f.completadoEn
                ? `Enviada el ${FECHA.format(new Date(f.completadoEn))}`
                : `En curso · última actividad ${FECHA.format(new Date(f.actualizadoEn))}`}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {f.participanteId !== null ? (
                <Link href={`/dashboard360/colun/personas/${f.participanteId}`}>
                  <Etiqueta color="var(--colun-verde)">Ver su línea base →</Etiqueta>
                </Link>
              ) : (
                <Etiqueta color="var(--colun-cafe)">Sin pareja en la línea base</Etiqueta>
              )}
              {s.nivel && <Etiqueta color={COLOR_NIVEL[s.nivel]}>{s.nivel}</Etiqueta>}
              {s.preliminares.length > 0 && <Etiqueta color="var(--colun-ambar)">Puntaje preliminar IA</Etiqueta>}
              {editor && base && base.correo !== f.correo && (
                <form action={vincular} className="inline">
                  <input type="hidden" name="id" value={f.id} />
                  <input type="hidden" name="participante" value="" />
                  <button type="submit" className="text-[11px] font-semibold text-[var(--d360-muted)] hover:text-[var(--colun-rojo)] hover:underline">
                    Unida a mano con {base.correo} · separar
                  </button>
                </form>
              )}
              {s.bloqueProductividad && (
                <Etiqueta color={s.bloqueProductividad === "Recomendado" ? "var(--colun-verde)" : "var(--colun-rojo)"}>
                  Productividad: {s.bloqueProductividad}
                </Etiqueta>
              )}
              {s.bloqueDiseno && (
                <Etiqueta color={s.bloqueDiseno === "Recomendado" ? "var(--colun-verde)" : "var(--colun-rojo)"}>
                  Diseño: {s.bloqueDiseno}
                </Etiqueta>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--d360-muted)]">Puntaje de salida</div>
            <div className="text-[56px] font-bold leading-none tabular-nums" style={{ color: s.nivel ? COLOR_NIVEL[s.nivel] : "var(--d360-muted)" }}>
              {s.total ?? "—"}
            </div>
            <div className="text-[12px] text-[var(--d360-muted)]">
              {s.total === null
                ? `pendiente: falta corregir ${s.pendientes.length} ${s.pendientes.length === 1 ? "ejercicio" : "ejercicios"}`
                : s.preliminares.length
                  ? `de 100 · preliminar: ${s.preliminares.length} de 3 ejercicios con la propuesta de la IA`
                  : "de 100"}
            </div>
          </div>
        </div>
      </section>

      {(sp.vinculada || sp.desvinculada) && (
        <p className="rounded-lg bg-[var(--colun-verde-suave)] p-3 text-[13px] font-semibold text-[var(--colun-verde)]">
          {sp.vinculada ? "Respuesta unida a su línea base." : "Respuesta separada de la línea base."}
        </p>
      )}

      {f.participanteId === null && editor && (
        <Seccion
          id="pareja"
          titulo="Unir con su línea base"
          bajada="El correo no coincide con ninguno del diagnóstico inicial. Si es un error de tipeo, únela a la persona correcta para que cuente en el contraste. Solo sugerencias: revisa antes de unir."
        >
          {candidatos.length === 0 ? (
            <p className="text-[13px] text-[var(--d360-muted)]">
              No hay correos parecidos en la línea base: probablemente no respondió el diagnóstico inicial.
            </p>
          ) : (
            <ul className="space-y-2 text-[13px]">
              {candidatos.map(({ p, d }) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--d360-border)] p-3">
                  <span>
                    <strong className="break-all">{p.correo}</strong>
                    <span className="text-[var(--d360-muted)]">
                      {" "}
                      · {p.gerencia}
                      {p.cargo ? ` · ${p.cargo}` : ""} · {d === 0 ? "mismo usuario, otro dominio" : `${d} ${d === 1 ? "letra distinta" : "letras distintas"}`}
                    </span>
                  </span>
                  <form action={vincular}>
                    <input type="hidden" name="id" value={f.id} />
                    <input type="hidden" name="participante" value={p.id} />
                    <button type="submit" className="colun-pildora">
                      Unir con esta persona
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      )}

      {base && (
        <Seccion
          titulo="Antes y después"
          bajada={`Línea base del ${FECHA.format(new Date(base.respondidoEn))} (${base.nivel}${base.revision === "preliminar" ? ", ejercicios con corrección preliminar" : ", ejercicios revisados"}) frente a esta salida. Sin grupo de comparación: el cambio no prueba causa.`}
        >
          <div className="overflow-x-auto">
            <table className="colun-tabla">
              <thead>
                <tr>
                  <th>Componente</th>
                  <th className="colun-num">Inicial</th>
                  <th className="colun-num">Salida</th>
                  <th className="colun-num">Diferencia</th>
                </tr>
              </thead>
              <tbody>
                {filasComparacion.map((x) => (
                  <tr key={x.etiqueta}>
                    <td>{x.etiqueta}</td>
                    <td className="colun-num">
                      {x.antes} <span className="text-[11px] text-[var(--d360-muted)]">/ {x.max}</span>
                    </td>
                    <td className="colun-num font-semibold">{x.despues ?? <span className="font-normal text-[var(--d360-muted)]">pendiente</span>}</td>
                    <td
                      className="colun-num font-bold"
                      style={x.despues !== null && x.despues !== x.antes ? { color: x.despues > x.antes ? "var(--colun-verde)" : "var(--colun-rojo)" } : undefined}
                    >
                      {x.despues === null ? "—" : x.despues === x.antes ? "±0" : `${x.despues > x.antes ? "+" : "−"}${Math.abs(x.despues - x.antes)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Seccion>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Seccion titulo={`Casos situacionales · ${s.casosTotal} de 50`}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CASOS_SALIDA.map((c) => {
              const ok = s.casos[c.p] === 5;
              return (
                <div key={c.p} className="flex items-center gap-3 rounded-xl border border-[var(--d360-border)] p-2.5 text-[13px]">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white"
                    style={{ background: ok ? "var(--colun-verde)" : "var(--colun-rojo)" }}
                  >
                    {ok ? "✓" : "✗"}
                  </span>
                  <span>
                    Pregunta {c.p.slice(1)} · respondió <strong>{(r[c.p] as string) ?? "—"}</strong>
                    {!ok && <span className="text-[var(--d360-muted)]"> (clave {c.clave})</span>}
                  </span>
                </div>
              );
            })}
          </div>
        </Seccion>
        <Seccion titulo="Dimensiones frente a su máximo">
          <div className="space-y-4">
            {DIMENSIONES.map((d) =>
              s.dimensiones[d.id] === null ? (
                <div key={d.id} className="text-[13px]">
                  <span className="font-semibold">{d.nombre}</span>
                  <span className="text-[var(--d360-muted)]"> · pendiente de corrección</span>
                </div>
              ) : (
                <Logro key={d.id} etiqueta={d.nombre} valor={s.dimensiones[d.id] as number} max={d.max} />
              ),
            )}
          </div>
        </Seccion>
      </div>

      <Seccion
        titulo="Corrección de los ejercicios 13 a 15"
        bajada="0 = ausente o inadecuado · 2 = mencionado de forma vaga · 3 = pertinente pero incompleto · 5 = explícito y aplicable. Una respuesta explícita de desconocimiento vale 0. No premiar extensión, cargo, jerga ni experiencia declarada."
        acciones={
          <form action={sugerir}>
            <input type="hidden" name="id" value={f.id} />
            <button type="submit" className="colun-pildora" disabled={f.estado !== "completa"}>
              ✦ Sugerir con IA
            </button>
          </form>
        }
      >
        {sp.guardado && <p className="mb-3 rounded-lg bg-[var(--colun-verde-suave)] p-3 text-[13px] font-semibold text-[var(--colun-verde)]">Corrección guardada.</p>}
        {sp.error && <p className="mb-3 rounded-lg bg-[var(--colun-rojo-suave)] p-3 text-[13px] font-semibold text-[var(--colun-rojo-oscuro)]">{sp.error}</p>}
        {sug && (
          <p className="mb-3 rounded-lg bg-[var(--colun-crema)] p-3 text-[12px] text-[var(--d360-ink-2)]">
            Hay una propuesta de la IA ({sug.modelo}, {FECHA.format(new Date(sug.en))}) precargada donde aún no hay corrección guardada.
            Mientras nadie la guarde, cuenta como <strong>puntaje preliminar</strong>. Revísala y guarda para confirmarla o ajustarla.
          </p>
        )}
        <form action={corregir} key={`${sug?.en ?? ""}-${JSON.stringify(f.correccion ?? {})}`} className="space-y-5">
          <input type="hidden" name="id" value={f.id} />
          {EJERCICIOS_SALIDA.map((e) => {
            const guardada = f.correccion?.[e.id];
            const propuesta = sug?.puntajes[e.id];
            const inicial = guardada?.criterios ?? propuesta;
            const texto = (r[e.p] as string | undefined) ?? "";
            return (
              <div key={e.id} className="rounded-xl border border-[var(--d360-border)] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[14px] font-bold">{e.nombre}</span>
                  <span className="text-[12px] text-[var(--d360-muted)]">
                    {guardada
                      ? `Guardada por ${guardada.por} · ${s.ejercicios[e.id]} / ${e.max}`
                      : propuesta
                        ? `Preliminar IA · ${s.ejercicios[e.id]} / ${e.max} · sin revisar`
                        : `Pendiente · máx. ${e.max}`}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap rounded-lg bg-[var(--colun-crema)] p-3 text-[13px] leading-relaxed">
                  {texto || <span className="text-[var(--d360-muted)]">Sin respuesta.</span>}
                </p>
                <ul className="mt-3 space-y-2">
                  {e.criterios.map((c, i) => (
                    <li key={c} className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span className="text-[var(--d360-ink-2)]">
                        {i + 1}. {c}
                      </span>
                      <span className="flex gap-1" role="radiogroup" aria-label={c}>
                        {ANCLAJES.map((a) => (
                          <label key={a.valor} title={a.texto} className="cursor-pointer">
                            <input
                              type="radio"
                              name={`${e.id}_${i}`}
                              value={a.valor}
                              defaultChecked={inicial?.[i] === a.valor}
                              className="peer sr-only"
                            />
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f1ece6] text-[12px] font-bold text-[#a39a91] peer-checked:bg-[var(--colun-rojo)] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--colun-rojo)]">
                              {a.valor}
                            </span>
                          </label>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
                {sug?.motivos[e.id] && (
                  <p className="mt-3 text-[12px] text-[var(--d360-ink-2)]">
                    <strong>Motivo de la IA:</strong> {sug.motivos[e.id]}
                  </p>
                )}
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="colun-pildora" disabled={f.estado !== "completa"}>
              Guardar corrección
            </button>
            <span className="text-[12px] text-[var(--d360-muted)]">
              Un ejercicio con algún criterio sin marcar no se guarda y queda pendiente.
            </span>
          </div>
        </form>
      </Seccion>

      <Seccion titulo="Respuestas">
        <dl className="space-y-3 text-[13px]">
          {PREGUNTAS.filter((p) => !["p13", "p14", "p15"].includes(p.id)).map((p) => (
            <div key={p.id} className="grid grid-cols-1 gap-x-4 gap-y-1 border-b border-[var(--d360-border)] pb-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <dt className="text-[var(--d360-ink-2)]">
                <strong>{p.n}.</strong> {p.enunciado}
              </dt>
              <dd className="whitespace-pre-wrap break-words font-semibold">{legible(p, r[p.id])}</dd>
            </div>
          ))}
        </dl>
      </Seccion>
    </div>
  );
}
