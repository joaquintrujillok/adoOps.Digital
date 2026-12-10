// Colún · Portafolio de oportunidades: las tareas que cada persona quiere
// mejorar (pregunta 26), con una clasificación editable. Todo parte "por
// validar": una tarea declarada no es un proyecto.

import Link from "next/link";
import { Etiqueta, Seccion, SinResultados } from "@/components/colun/piezas";
import { casosDeclarados } from "@/lib/colun/abiertas";
import { oportunidades } from "@/lib/colun/agregados";
import { emparejar, filtrarPares } from "@/lib/colun/contraste";
import { PREGUNTA_POR_ID } from "@/lib/colun/instrumento-salida";
import { listarSalida } from "@/lib/colun/salida-datos";
import { clasificaciones } from "@/lib/colun/datos";
import { CAMPOS_OPORTUNIDAD, CUADRANTES, POR_VALIDAR, SIN_CLASIFICACION, type Clasificacion } from "@/lib/colun/modelo";
import { cargar, COLOR_CUADRANTE, conFiltros, type ParamsColun } from "@/lib/colun/pagina";
import { clasificarOportunidad } from "../acciones";

const FECHA = new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeZone: "America/Santiago" });
const ESTADOS = [POR_VALIDAR, ...CAMPOS_OPORTUNIDAD.find((c) => c.id === "estado")!.opciones];
const textoDe = (id: string, v: unknown) => PREGUNTA_POR_ID.get(id)?.opciones?.find((o) => o.valor === v)?.texto ?? "—";
const recorte = (t: unknown, n: number) => {
  const x = typeof t === "string" ? t.trim() : "";
  return x.length > n ? `${x.slice(0, n)}…` : x;
};

function Ficha({ c }: { c: Clasificacion }) {
  const chips = CAMPOS_OPORTUNIDAD.filter((k) => k.id !== "estado").map((k) => [k.nombre, c[k.id]] as const);
  return (
    <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 text-[12px] sm:grid-cols-2">
      {[["Proceso", c.proceso] as const, ...chips, ["Responsable", c.responsable] as const].map(([k, v]) => (
        <div key={k} className="flex gap-1.5">
          <dt className="text-[var(--d360-muted)]">{k}:</dt>
          <dd className={v ? "font-semibold" : "italic text-[var(--d360-muted)]"}>{v ?? "por validar"}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function OportunidadesColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const [{ todos, ps, sp, config, uno, filtros }, clas, filas] = await Promise.all([cargar(searchParams), clasificaciones(), listarSalida()]);
  if (ps.length === 0) return <SinResultados />;
  const todas = oportunidades(ps, config.matriz).map((o) => ({ ...o, c: clas.get(o.p.id) ?? SIN_CLASIFICACION }));
  const cuad = CUADRANTES.find((x) => x.id === uno("c"))?.id;
  const estado = ESTADOS.includes(uno("estado")) ? uno("estado") : "";
  const estadoDe = (c: Clasificacion) => c.estado ?? POR_VALIDAR;
  const lista = todas.filter((o) => (!cuad || o.cuadrante === cuad) && (!estado || estadoDe(o.c) === estado));
  const conP11 = ps.filter((p) => config.matriz.oportunidad.includes(p.infoTarea)).length;
  const validadas = todas.filter((o) => o.c.estado && o.c.estado !== "Idea").length;
  const paresCierre = filtrarPares(emparejar(todos, filas), ps, ps.length < todos.length, { gerencia: filtros.gerencia, bloque: "todos" });
  const gerenciaDe = new Map(paresCierre.map((x) => [x.f.id, x.p?.gerencia ?? null]));
  const casos = casosDeclarados(paresCierre.map((x) => x.f));
  const enlace = (extra: Record<string, string | undefined>) =>
    conFiltros("/dashboard360/colun/oportunidades", sp, { c: cuad, estado: estado || undefined, ...extra });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border-2 border-dashed border-[var(--colun-ambar)] bg-[#fdf7ec] p-4 text-[13px] leading-relaxed">
        <strong>Tres cifras distintas, que no se deben confundir.</strong> <strong>{todas.length}</strong> personas escribieron una
        tarea concreta (P26, opcional). <strong>{conP11}</strong> dicen tener una tarea con información disponible (P11{" "}
        {config.matriz.oportunidad.join(", ")}). <strong>{validadas}</strong> {validadas === 1 ? "tarea está" : "tareas están"} en validación, piloto o implementación.
        Una tarea declarada <strong>no es un proyecto validado</strong>: la clasificación de abajo parte «por validar» y la
        completa el equipo.
      </div>

      <Seccion
        titulo="Portafolio de oportunidades"
        n={lista.length}
        bajada="Filtra por cuadrante de la estrategia de continuidad y por estado. Cada tarea se clasifica con «Clasificar»; queda registrado quién lo hizo."
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <Link href={enlace({ c: undefined })} className="colun-pestana" data-activa={!cuad}>
            Todos los cuadrantes ({todas.length})
          </Link>
          {CUADRANTES.map((q) => (
            <Link key={q.id} href={enlace({ c: q.id })} className="colun-pestana" data-activa={cuad === q.id}>
              {q.id} ({todas.filter((o) => o.cuadrante === q.id).length})
            </Link>
          ))}
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          <Link href={enlace({ estado: undefined })} className="colun-pestana" data-activa={!estado}>
            Todos los estados
          </Link>
          {ESTADOS.map((e) => (
            <Link key={e} href={enlace({ estado: e })} className="colun-pestana" data-activa={estado === e}>
              {e} ({todas.filter((o) => estadoDe(o.c) === e).length})
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {lista.map(({ p, cuadrante, c }) => (
            <article key={p.id} className="rounded-xl border border-[var(--d360-border)] p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Etiqueta color={c.estado ? "var(--colun-verde)" : "var(--colun-ambar)"}>{estadoDe(c)}</Etiqueta>
                <Etiqueta color={COLOR_CUADRANTE[cuadrante]}>{cuadrante}</Etiqueta>
              </div>
              <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{p.tareaReal?.trim()}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-[var(--d360-ink-2)]">
                <span className="font-semibold">{p.gerencia}</span>
                <span>·</span>
                <Link href={conFiltros(`/dashboard360/colun/personas/${p.id}`, sp)} className="hover:text-[var(--colun-rojo)] hover:underline">
                  {p.correo}
                </Link>
                <span>· {p.total} pts</span>
              </div>
              <Ficha c={c} />
              <details className="mt-3 border-t border-[var(--d360-border)] pt-3">
                <summary className="cursor-pointer text-[12px] font-semibold text-[var(--colun-rojo)]">
                  Clasificar
                  {c.actualizadoPor && (
                    <span className="font-normal text-[var(--d360-muted)]">
                      {" "}
                      · última edición de {c.actualizadoPor}, {FECHA.format(new Date(c.actualizadoEn!))}
                    </span>
                  )}
                </summary>
                <form action={clasificarOportunidad} className="mt-3 grid grid-cols-1 gap-2 text-[12px] sm:grid-cols-2">
                  <input type="hidden" name="id" value={p.id} />
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="text-[var(--d360-ink-2)]">Proceso</span>
                    <input name="proceso" defaultValue={c.proceso ?? ""} placeholder="Por validar" className="colun-campo" maxLength={300} />
                  </label>
                  {CAMPOS_OPORTUNIDAD.map((k) => (
                    <label key={k.id} className="flex flex-col gap-1">
                      <span className="text-[var(--d360-ink-2)]">{k.nombre}</span>
                      <select name={k.id} defaultValue={c[k.id] ?? ""} className="colun-campo">
                        <option value="">Por validar</option>
                        {k.opciones.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <label className="flex flex-col gap-1">
                    <span className="text-[var(--d360-ink-2)]">Responsable</span>
                    <input name="responsable" defaultValue={c.responsable ?? ""} placeholder="Por validar" className="colun-campo" maxLength={120} />
                  </label>
                  <div className="flex items-end sm:col-span-2">
                    <button type="submit" className="colun-pildora">
                      Guardar clasificación
                    </button>
                  </div>
                </form>
              </details>
            </article>
          ))}
        </div>
        {lista.length === 0 && <p className="text-[13px] text-[var(--d360-muted)]">No hay tareas con estos filtros.</p>}
      </Seccion>

      <Seccion
        titulo={`Casos de la evaluación de cierre: ${casos.length} ${casos.length === 1 ? "persona dice" : "personas dicen"} haber aplicado IA en una tarea real`}
        n={casos.length}
        bajada="Preguntas 21 y 23 de la evaluación de cierre, de quienes marcaron en la 22 que la probaron en una tarea real, la usan repetidamente o la incorporaron al proceso del equipo. Declarado y por validar: la evidencia que informaron (pregunta 26) va junto a cada caso."
      >
        {casos.length === 0 ? (
          <p className="text-[13px] text-[var(--d360-muted)]">Todavía no hay casos declarados con estos filtros.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {casos.map((f) => (
              <article key={f.id} className="rounded-xl border border-[var(--d360-border)] p-4 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <Etiqueta color={f.respuestas.p22 === "D" ? "var(--colun-celeste)" : "var(--colun-verde)"}>
                    {textoDe("p22", f.respuestas.p22).replace(/\.$/, "")}
                  </Etiqueta>
                  <Etiqueta color="var(--colun-ambar)">Por validar</Etiqueta>
                  <span className="text-[11px] text-[var(--d360-muted)]">
                    {gerenciaDe.get(f.id) ?? "Sin pareja en la línea base"} · {textoDe("p2", f.respuestas.p2).split(" · ")[0]}
                  </span>
                </div>
                <p className="mt-2 leading-relaxed">{recorte(f.respuestas.p21, 420)}</p>
                {!!recorte(f.respuestas.p23, 1) && (
                  <p className="mt-2 text-[12px] leading-relaxed text-[var(--d360-ink-2)]">
                    <strong>Resultado:</strong> {recorte(f.respuestas.p23, 300)}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--d360-muted)]">
                  <span>Evidencia: {textoDe("p26", f.respuestas.p26)}</span>
                  <Link href={`/dashboard360/colun/salida/${f.id}`} className="font-semibold text-[var(--colun-rojo)] hover:underline">
                    Ver respuesta completa →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </Seccion>
    </div>
  );
}
