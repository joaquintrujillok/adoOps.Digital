// Colún · Contraste inicial ↔ salida (Parte 3). Vive en "Evaluación e impacto".
//
// Separa lo verificado (casos y ejercicios corregidos) de lo declarado
// (adopción, tiempos, mejoras). Siempre muestra los n: inicial, final,
// emparejados y sin pareja. Sin salidas enviadas, se ve el estado vacío.

import Link from "next/link";
import { Cifra, Etiqueta, N, Seccion } from "@/components/colun/piezas";
import { temasP28 } from "@/lib/colun/abiertas";
import {
  adopcion,
  competencias,
  emparejar,
  evidencia,
  filtrarPares,
  impactoTiempo,
  matrizActualizada,
  mejoras,
  OPCIONES_BLOQUE,
  porBloque,
  transferencia,
  utilidad,
} from "@/lib/colun/contraste";
import { PREGUNTA_POR_ID } from "@/lib/colun/instrumento-salida";
import { NOMBRES_NIVEL } from "@/lib/colun/modelo";
import { cargar, COLOR_CUADRANTE, COLOR_NIVEL, conFiltros, fmt1, fmtPct, type ParamsColun } from "@/lib/colun/pagina";
import { listarSalida } from "@/lib/colun/salida-datos";

const signo = (x: number, u = "") => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${fmt1(Math.abs(x))}${u}`;
const opcionesDe = (id: string) => PREGUNTA_POR_ID.get(id)?.opciones ?? [];

/**
 * Lectura de una diferencia según la dirección deseable (1 = mejor si sube,
 * −1 = mejor si baja, 0 = no se juzga). Bajo 1 pp se lee "sin cambio". El color
 * nunca va solo: siempre lleva la palabra.
 */
function lectura(d: number, polaridad: 1 | -1 | 0, umbral = 1) {
  if (Math.abs(d) < umbral) return { texto: "sin cambio", color: "var(--d360-muted)", flecha: "=" };
  if (polaridad === 0) return { texto: d > 0 ? "sube" : "baja", color: "var(--d360-ink-2)", flecha: d > 0 ? "↑" : "↓" };
  const bueno = d * polaridad > 0;
  return { texto: bueno ? "mejora" : "empeora", color: bueno ? "var(--colun-verde)" : "var(--colun-rojo)", flecha: d > 0 ? "↑" : "↓" };
}

function Diferencia({ d, polaridad, unidad = " pp" }: { d: number; polaridad: 1 | -1 | 0; unidad?: string }) {
  const l = lectura(d, polaridad);
  return (
    <div className="text-right tabular-nums leading-tight" style={{ color: l.color }} title="Diferencia en puntos porcentuales">
      <div className="font-bold">{signo(d, unidad)}</div>
      <div className="text-[10px] font-semibold uppercase tracking-[0.04em]">
        {l.flecha} {l.texto}
      </div>
    </div>
  );
}

/** Dos barras (inicial y salida) con la diferencia y si es mejora o retroceso. */
function AntesDespues({
  etiqueta,
  inicial,
  final,
  polaridad = 1,
  max = 100,
}: {
  etiqueta: string;
  inicial: number;
  final: number;
  polaridad?: 1 | -1 | 0;
  max?: number;
}) {
  const ancho = (v: number) => `${Math.min((v / max) * 100, 100)}%`;
  const d = final - inicial;
  return (
    <div className="grid grid-cols-1 gap-1 text-[12px] sm:grid-cols-[minmax(0,240px)_1fr_84px] sm:items-center sm:gap-3">
      <div className="leading-tight text-[var(--d360-ink-2)]">{etiqueta}</div>
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <div className="h-2.5 flex-1 rounded-full bg-[#f1ece6]">
            <div className="h-full rounded-full bg-[var(--colun-cafe)] opacity-60" style={{ width: ancho(inicial) }} />
          </div>
          <span className="w-10 text-right tabular-nums text-[var(--d360-muted)]">{fmtPct(inicial)}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-2.5 flex-1 rounded-full bg-[#f1ece6]">
            <div className="h-full rounded-full bg-[var(--colun-verde)]" style={{ width: ancho(final) }} />
          </div>
          <span className="w-10 text-right font-semibold tabular-nums">{fmtPct(final)}</span>
        </div>
      </div>
      <Diferencia d={d} polaridad={polaridad} />
    </div>
  );
}

function Leyenda() {
  return (
    <div className="mb-3 flex flex-wrap gap-4 text-[11px] text-[var(--d360-muted)]">
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-5 rounded-full bg-[var(--colun-cafe)] opacity-60" /> Inicial
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-5 rounded-full bg-[var(--colun-verde)]" /> Salida
      </span>
      <span>pp = puntos porcentuales</span>
      <span>
        <strong className="text-[var(--colun-verde)]">mejora</strong> / <strong className="text-[var(--colun-rojo)]">empeora</strong> según
        lo deseable para cada opción (por ejemplo, que baje «Nunca» es mejora)
      </span>
    </div>
  );
}

function Vacio({ texto }: { texto: string }) {
  return <p className="rounded-xl bg-[var(--colun-crema)] p-4 text-[13px] text-[var(--d360-ink-2)]">{texto}</p>;
}

export default async function ContrasteColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const [{ todos, ps, sp, config, uno, filtros }, filas] = await Promise.all([cargar(searchParams), listarSalida()]);
  const bloque = OPCIONES_BLOQUE.some((b) => b.id === uno("bloque")) ? uno("bloque") : "";
  const hayFiltroBase = ps.length < todos.length;
  const todosPares = emparejar(todos, filas);
  const pares = filtrarPares(todosPares, ps, hayFiltroBase, { gerencia: filtros.gerencia, bloque });
  const paresTodos = filtrarPares(todosPares, ps, hayFiltroBase, { gerencia: filtros.gerencia, bloque: "todos" });
  const noCursaron = paresTodos.filter((x) => x.f.respuestas.p2 === "D").length;
  const temas = temasP28(pares.map((x) => x.f));
  const emparejados = pares.filter((x) => x.p);
  const sinPareja = pares.length - emparejados.length;
  const comp = competencias(pares);
  const pendientes = emparejados.filter((x) => x.s.total === null).length;
  const adop = adopcion(pares);
  const trans = transferencia(pares);
  const tiempo = impactoTiempo(pares);
  const mej = mejoras(pares);
  const evid = evidencia(pares);
  const util = utilidad(pares);
  const bloques = porBloque(paresTodos);
  const matriz = matrizActualizada(pares, config.matriz);
  const cambian = matriz.filter((m) => m.cambia);
  const vacio = pares.length === 0;
  const descarga = (formato: string) =>
    conFiltros("/api/dashboard360/colun/contraste/export", sp, { bloque: bloque || undefined, formato });

  return (
    <div className="space-y-6">
      <Seccion
        titulo="Contraste: línea base y evaluación de salida"
        bajada={
          <>
            Compara a las mismas personas, unidas por correo. Los filtros de gerencia, nivel inicial y fecha se aplican a la línea
            base; el de bloque, a la pregunta 2 de salida.
            {hayFiltroBase && sinPareja === 0 && " Con filtros de línea base, las salidas sin pareja quedan fuera."}
            {bloque === "" && noCursaron > 0 && (
              <>
                {" "}
                <strong>
                  Por defecto quedan fuera {noCursaron} {noCursaron === 1 ? "persona que declaró" : "personas que declararon"} no haber
                  cursado ningún bloque
                </strong>
                : no pueden mostrar impacto del programa. Inclúyelas con el filtro de bloque.
              </>
            )}
          </>
        }
        acciones={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <form className="flex items-center gap-2" action="/dashboard360/colun/contraste">
              {["gerencia", "nivel", "corte"].map((k) => (uno(k) ? <input key={k} type="hidden" name={k} value={uno(k)} /> : null))}
              <select name="bloque" defaultValue={bloque} className="colun-campo" aria-label="Bloque cursado">
                {OPCIONES_BLOQUE.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nombre}
                  </option>
                ))}
              </select>
              <button type="submit" className="colun-pildora">
                Filtrar
              </button>
            </form>
            {!vacio && (
              <>
                <a href={descarga("xlsx")} className="colun-pildora" download title="Antes y después y las 28 respuestas, con los filtros de esta vista">
                  Descargar Excel
                </a>
                <a href={descarga("csv")} className="colun-pildora" download title="Lo mismo en una sola tabla CSV">
                  Descargar CSV
                </a>
              </>
            )}
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Cifra etiqueta="n inicial" valor={String(ps.length)} nota="Línea base con los filtros" acento="var(--colun-cafe)" />
          <Cifra etiqueta="n final" valor={String(pares.length)} nota="Salidas enviadas con los filtros" acento="var(--colun-celeste)" />
          <Cifra
            etiqueta="Emparejados"
            valor={String(emparejados.length)}
            nota={`${comp.n} con corrección completa · ${pendientes} ${pendientes === 1 ? "pendiente" : "pendientes"}`}
            acento="var(--colun-verde)"
          />
          <Cifra etiqueta="Sin pareja" valor={String(sinPareja)} nota="Correo que no está en la línea base" acento="var(--colun-ambar)" />
        </div>
      </Seccion>

      {vacio ? (
        <Vacio texto="Todavía no hay evaluaciones de salida enviadas con estos filtros. Esta vista se llena sola a medida que llegan las respuestas del formulario de salida y se corrigen sus ejercicios." />
      ) : (
        <>
          <Seccion
            titulo={
              comp.n
                ? `Competencias: el puntaje promedio ${comp.final - comp.inicial >= 1 ? "sube" : comp.final - comp.inicial <= -1 ? "baja" : "se mantiene"} de ${fmt1(comp.inicial)} a ${fmt1(comp.final)}`
                : "Competencias"
            }
            n={comp.n}
            bajada={
              <>
                Verificado: casos con clave y ejercicios 13 a 15 puntuados con la rúbrica. Solo pares con los tres ejercicios puntuados.
                {comp.preliminares > 0 && (
                  <strong className="text-[var(--colun-ambar)]">
                    {" "}
                    {comp.preliminares} de {comp.n} con puntaje preliminar de la IA, sin revisión humana: el resultado puede cambiar al
                    revisarlos.
                  </strong>
                )}
              </>
            }
          >
            {comp.n === 0 ? (
              <Vacio texto="Aún no hay pares con los ejercicios 13 a 15 puntuados. Precorrígelos con IA o corrígelos en Evaluación de salida." />
            ) : (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-end gap-6">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--d360-muted)]">Inicial</div>
                      <div className="text-[36px] font-bold tabular-nums text-[var(--colun-cafe)]">{fmt1(comp.inicial)}</div>
                    </div>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--d360-muted)]">Salida</div>
                      <div className="text-[36px] font-bold tabular-nums text-[var(--colun-verde)]">{fmt1(comp.final)}</div>
                    </div>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--d360-muted)]">Diferencia</div>
                      <div className="text-[36px] font-bold tabular-nums" style={{ color: lectura(comp.final - comp.inicial, 1).color }}>
                        {signo(comp.final - comp.inicial)}
                      </div>
                      <div className="text-[11px] font-bold uppercase" style={{ color: lectura(comp.final - comp.inicial, 1).color }}>
                        {lectura(comp.final - comp.inicial, 1).flecha} {lectura(comp.final - comp.inicial, 1).texto}
                      </div>
                    </div>
                  </div>
                  <Leyenda />
                  {comp.dimensiones.map((d) => (
                    <AntesDespues key={d.id} etiqueta={`${d.nombre} (% del máximo)`} inicial={d.inicial} final={d.final} />
                  ))}
                </div>
                <div>
                  <h3 className="mb-2 text-[13px] font-bold">
                    Movimiento de nivel · {comp.suben} suben, {comp.bajan} bajan, {comp.n - comp.suben - comp.bajan} {comp.n - comp.suben - comp.bajan === 1 ? "se mantiene" : "se mantienen"}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="colun-tabla">
                      <thead>
                        <tr>
                          <th>Inicial ↓ · Salida →</th>
                          {NOMBRES_NIVEL.map((n) => (
                            <th key={n} className="colun-num">
                              {n}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {NOMBRES_NIVEL.map((a, i) => (
                          <tr key={a}>
                            <td>
                              <Etiqueta color={COLOR_NIVEL[a]}>{a}</Etiqueta>
                            </td>
                            {NOMBRES_NIVEL.map((b, j) => (
                              <td
                                key={b}
                                className="colun-num font-semibold"
                                style={comp.movimiento[a][b] && j !== i ? { color: j > i ? "var(--colun-verde)" : "var(--colun-rojo)" } : undefined}
                              >
                                {comp.movimiento[a][b] || "·"}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--d360-muted)]">Verde: sube de nivel. Rojo: baja. Diagonal: se mantiene.</p>
                </div>
              </div>
            )}
          </Seccion>

          <Seccion
            titulo="Adopción: cómo cambia el uso declarado"
            n={emparejados.length}
            bajada="Declarado por las personas, no verificado. Pares emparejados. En las preguntas de selección múltiple los porcentajes no suman 100."
          >
            <ul className="mb-5 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
              {adop.map((a) => {
                const l = lectura(a.resumen.final - a.resumen.inicial, 1);
                return (
                  <li key={a.pregunta} className="rounded-xl border border-[var(--d360-border)] p-3 text-[13px]">
                    <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--d360-muted)]">{a.titulo}</div>
                    <div className="mt-1">
                      Quien {a.resumen.texto}: <strong>{fmtPct(a.resumen.inicial)}</strong> → <strong>{fmtPct(a.resumen.final)}</strong>
                    </div>
                    <div className="mt-1 text-[12px] font-bold" style={{ color: l.color }}>
                      {l.flecha} {signo(a.resumen.final - a.resumen.inicial, " pp")} · {l.texto}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Leyenda />
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {adop.map((a) => (
                <div key={a.pregunta} className="space-y-2">
                  <h3 className="text-[13px] font-bold">
                    {a.titulo} <span className="font-normal text-[var(--d360-muted)]">· {a.pregunta}{a.multiple ? " · múltiple" : ""}</span>
                  </h3>
                  {a.filas.map((f) => (
                    <AntesDespues key={f.letra} etiqueta={`${f.letra}. ${f.texto}`} inicial={f.inicial} final={f.final} polaridad={f.polaridad} />
                  ))}
                </div>
              ))}
            </div>
          </Seccion>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Seccion
              titulo={`Transferencia: ${fmtPct(trans.aplicada)} ya la probó en una tarea real`}
              n={trans.n}
              bajada="Declarado. Pregunta 22: estado del caso en que aplicó lo aprendido."
            >
              <div className="mb-4 grid grid-cols-2 gap-3">
                <Cifra etiqueta="D, E o F" valor={fmtPct(trans.aplicada)} nota="Probada en tarea real o más" acento="var(--colun-verde-claro)" />
                <Cifra etiqueta="E o F" valor={fmtPct(trans.sostenida)} nota="Uso repetido o incorporada al proceso" acento="var(--colun-verde)" />
              </div>
              <ul className="space-y-1 text-[12px]">
                {trans.distribucion.map((d) => (
                  <li key={d.letra} className="flex justify-between gap-3">
                    <span className="text-[var(--d360-ink-2)]">
                      {d.letra}. {opcionesDe("p22").find((o) => o.valor === d.letra)?.texto}
                    </span>
                    <strong className="tabular-nums">{d.n}</strong>
                  </li>
                ))}
              </ul>
            </Seccion>

            <Seccion titulo="Impacto en tiempo (pregunta 24)" bajada="Declarado. Lo registrado se informa aparte de lo estimado; nunca se suman.">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {tiempo.tipos.map((t) => (
                  <div key={t.tipo} className="rounded-xl border border-[var(--d360-border)] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--d360-muted)]">
                        {t.tipo === "registrado" ? "Registrado" : "Estimado"}
                      </span>
                      <N n={t.n} />
                    </div>
                    {t.n ? (
                      <>
                        <div className="mt-2 text-[28px] font-bold tabular-nums">{fmt1(t.medianaPorEjecucion)} min</div>
                        <div className="text-[12px] text-[var(--d360-ink-2)]">mediana ahorrada por ejecución</div>
                        {t.medianaHorasMes !== null && (
                          <div className="mt-2 text-[12px] text-[var(--d360-ink-2)]">
                            <strong>{fmt1(t.medianaHorasMes)} h/mes</strong> de mediana (n = {t.nMes} con frecuencia)
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="mt-2 text-[12px] text-[var(--d360-muted)]">Sin respuestas de este tipo.</div>
                    )}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[12px] text-[var(--d360-muted)]">
                No medido: {tiempo.noMedido} · No aplica: {tiempo.noAplica}
              </p>
            </Seccion>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Seccion titulo="Mejoras percibidas (pregunta 25)" bajada="Declarado. % que declara mejora (algo o considerable) entre quienes observaron el aspecto.">
              <div className="space-y-2">
                {mej.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="text-[var(--d360-ink-2)]">{m.texto}</span>
                    <span className="whitespace-nowrap tabular-nums">
                      <strong>{m.n ? fmtPct(m.pct) : "—"}</strong>{" "}
                      <span className="text-[11px] text-[var(--d360-muted)]">
                        n = {m.n} · {m.noObservado} no observado
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </Seccion>
            <Seccion titulo="Evidencia y utilidad" n={pares.length} bajada="Pregunta 26: qué respalda lo informado. Pregunta 27: utilidad de los talleres.">
              <ul className="space-y-1 text-[12px]">
                {evid.map((d) => (
                  <li key={d.letra} className="flex justify-between gap-3">
                    <span className="text-[var(--d360-ink-2)]">
                      {d.letra}. {opcionesDe("p26").find((o) => o.valor === d.letra)?.texto}
                    </span>
                    <strong className="tabular-nums">{d.n}</strong>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[13px]">
                Utilidad de los talleres: <strong>{util.n ? fmtPct(util.pct45) : "—"}</strong> responde 4 o 5 (n = {util.n}, sin «no puedo
                evaluar»).
              </p>
            </Seccion>
          </div>

          <Seccion
            titulo="Por bloque cursado"
            n={paresTodos.length}
            bajada="Pregunta 2 de salida. Incluye siempre la fila de quienes declararon no haber cursado ningún bloque, como referencia."
          >
            <div className="overflow-x-auto">
              <table className="colun-tabla">
                <thead>
                  <tr>
                    <th>Bloque</th>
                    <th className="colun-num">n</th>
                    <th className="colun-num">Con corrección</th>
                    <th className="colun-num">Inicial</th>
                    <th className="colun-num">Salida</th>
                    <th className="colun-num">Diferencia</th>
                    <th className="colun-num">Probada en tarea real</th>
                  </tr>
                </thead>
                <tbody>
                  {bloques.map((b) => (
                    <tr key={b.id}>
                      <td className="font-semibold">{b.nombre}</td>
                      <td className="colun-num">{b.n}</td>
                      <td className="colun-num">{b.nCompetencias}</td>
                      <td className="colun-num">{b.nCompetencias ? fmt1(b.inicial) : "—"}</td>
                      <td className="colun-num">{b.nCompetencias ? fmt1(b.final) : "—"}</td>
                      <td className="colun-num font-bold" style={b.nCompetencias ? { color: lectura(b.final - b.inicial, 1).color } : undefined}>
                        {b.nCompetencias ? `${signo(b.final - b.inicial)} · ${lectura(b.final - b.inicial, 1).texto}` : "—"}
                      </td>
                      <td className="colun-num">{b.n ? fmtPct(b.aplicada) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Seccion>

          <Seccion
            titulo={temas.temas[0]?.n ? `Qué piden para seguir: lo más repetido es «${temas.temas[0].nombre.toLowerCase()}»` : "Qué piden para seguir aplicando IA"}
            n={temas.conTexto}
            bajada={
              <>
                Pregunta 28, opcional. {temas.conTexto} de {temas.total} escribieron algo con contenido. Clasificación automática por
                palabras clave: una respuesta puede tener varios temas, así que no suman 100. {temas.sinTema > 0 && `${temas.sinTema} no calzan con ningún tema.`}{" "}
                Los casos que describieron (preguntas 21 y 23) están en el Portafolio de oportunidades.
              </>
            }
          >
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {temas.temas
                .filter((t) => t.n > 0)
                .map((t) => (
                  <div key={t.id} className="rounded-xl border border-[var(--d360-border)] p-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-[13px] font-bold">{t.nombre}</h3>
                      <span className="whitespace-nowrap text-[13px] tabular-nums">
                        <strong>{fmtPct(t.pct)}</strong> <span className="text-[11px] text-[var(--d360-muted)]">n = {t.n}</span>
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-[12px] text-[var(--d360-ink-2)]">
                      {t.citas.map((c) => (
                        <li key={c.id} className="border-l-2 border-[var(--colun-crema)] pl-2">
                          «{c.texto.length > 220 ? `${c.texto.slice(0, 220)}…` : c.texto}»{" "}
                          <Link href={`/dashboard360/colun/salida/${c.id}`} className="text-[var(--colun-rojo)] hover:underline">
                            ver
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </Seccion>

          <Seccion
            titulo={`Matriz actualizada: ${cambian.length} de ${matriz.length} cambian de cuadrante`}
            n={matriz.length}
            bajada={
              <>
                Competencia con el puntaje de salida (≥ {config.matriz.umbralCompetencia}); oportunidad = identificó al menos una
                aplicación concreta (pregunta 22, B a F). Solo pares con corrección completa.
              </>
            }
          >
            {cambian.length === 0 ? (
              <Vacio texto={matriz.length ? "Nadie cambia de cuadrante todavía." : "Aún no hay pares con corrección completa."} />
            ) : (
              <div className="overflow-x-auto">
                <table className="colun-tabla">
                  <thead>
                    <tr>
                      <th>Correo</th>
                      <th>Gerencia</th>
                      <th className="colun-num">Inicial → salida</th>
                      <th>Cuadrante inicial</th>
                      <th>Cuadrante al cierre</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cambian.map((m) => (
                      <tr key={m.par.f.id}>
                        <td>
                          <Link href={`/dashboard360/colun/salida/${m.par.f.id}`} className="font-semibold hover:text-[var(--colun-rojo)] hover:underline">
                            {m.par.f.correo}
                          </Link>
                        </td>
                        <td>{m.par.p.gerencia}</td>
                        <td className="colun-num">
                          {m.par.p.total} → <strong>{m.par.s.total}</strong>
                        </td>
                        <td>
                          <Etiqueta color={COLOR_CUADRANTE[m.antes]}>{m.antes}</Etiqueta>
                        </td>
                        <td>
                          <Etiqueta color={COLOR_CUADRANTE[m.despues]}>{m.despues}</Etiqueta>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Seccion>
        </>
      )}

      <p className="rounded-2xl border border-[var(--d360-border)] bg-white p-4 text-[12px] leading-relaxed text-[var(--d360-ink-2)]">
        <strong>Cómo leer este contraste.</strong> No hay grupo de comparación: un cambio entre la línea base y la salida no prueba
        que lo haya causado el programa. Los resultados <strong>verificados</strong> (casos con clave y ejercicios corregidos con
        rúbrica) se reportan separados de los <strong>declarados</strong> (uso, tiempos, mejoras y evidencia informados por cada
        persona). Los tiempos registrados y estimados nunca se suman. Ver{" "}
        <Link href={conFiltros("/dashboard360/colun/salida", sp)} className="font-semibold text-[var(--colun-rojo)] hover:underline">
          Evaluación de salida
        </Link>{" "}
        para corregir los ejercicios pendientes.
      </p>
    </div>
  );
}
