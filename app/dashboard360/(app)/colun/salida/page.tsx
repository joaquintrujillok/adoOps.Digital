// Colún · Evaluación de salida: avance de las respuestas y cola de corrección.

import Link from "next/link";
import { Cifra, Etiqueta, Seccion } from "@/components/colun/piezas";
import { candidatosPareja } from "@/lib/colun/contraste";
import { COLOR_NIVEL, datosColun } from "@/lib/colun/pagina";
import { puntuar } from "@/lib/colun/salida";
import { listarSalida } from "@/lib/colun/salida-datos";
import { PREGUNTA_POR_ID } from "@/lib/colun/instrumento-salida";
import { url } from "@/lib/site";
import { precorregirTodas } from "./acciones";

// La precorrección masiva llama a la IA varias veces en una misma acción.
export const maxDuration = 300;

const FECHA = new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeStyle: "short", timeZone: "America/Santiago" });
const BLOQUE: Record<string, string> = Object.fromEntries(
  PREGUNTA_POR_ID.get("p2")!.opciones!.map((o) => [o.valor, o.texto.split(" · ")[0]]),
);

export default async function SalidaColun({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ todos, editor }, filas, sp] = await Promise.all([datosColun(), listarSalida(), searchParams]);
  const enlace = url("/colun/salida");
  const completas = filas.filter((f) => f.estado === "completa");
  const conPuntaje = completas.map((f) => ({ f, s: puntuar(f.respuestas, f.correccion, f.sugerencia) }));
  const pendientes = conPuntaje.filter((x) => x.s.pendientes.length > 0);
  const preliminares = conPuntaje.filter((x) => !x.s.pendientes.length && x.s.preliminares.length > 0);
  const revisadas = conPuntaje.filter((x) => !x.s.pendientes.length && !x.s.preliminares.length);
  const vinculados = new Set(filas.map((f) => f.participanteId).filter((x): x is number => x !== null));
  const posible = new Map(
    completas
      .filter((f) => f.participanteId === null)
      .map((f) => [f.id, candidatosPareja(f.correo, todos, vinculados, 1)[0]?.p ?? null] as const),
  );
  const emparejadas = completas.filter((f) => f.participanteId !== null).length;
  // En curso primero las más recientes; después las completas por fecha.
  const orden = [...conPuntaje].sort((a, b) => (b.f.completadoEn ?? "").localeCompare(a.f.completadoEn ?? ""));
  const enCurso = filas.filter((f) => f.estado === "en_curso");

  return (
    <div className="space-y-6">
      <Seccion
        titulo="Evaluación de salida"
        bajada="Formulario público para participantes: 28 preguntas, una por pantalla, guardado parcial por correo. No muestra puntajes ni respuestas correctas."
        acciones={
          <a href="/colun/salida" target="_blank" rel="noreferrer" className="colun-pildora">
            Abrir formulario ↗
          </a>
        }
      >
        <div className="rounded-xl bg-[var(--colun-crema)] p-3 text-[13px]">
          Enlace para enviar: <code className="break-all font-semibold">{enlace}</code>
        </div>
      </Seccion>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Cifra etiqueta="Enviadas" valor={String(completas.length)} nota={`${enCurso.length} en curso, sin enviar`} />
        <Cifra
          etiqueta="Con pareja en la línea base"
          valor={String(emparejadas)}
          nota={`${completas.length - emparejadas} sin pareja (correo no está en el diagnóstico inicial)`}
          acento="var(--colun-verde)"
        />
        <Cifra
          etiqueta="Con puntaje preliminar"
          valor={String(preliminares.length)}
          nota={`Ejercicios 13 a 15 con propuesta de la IA, sin revisión humana · ${pendientes.length} sin puntaje`}
          acento="var(--colun-ambar)"
        />
        <Cifra
          etiqueta="Revisadas"
          valor={String(revisadas.length)}
          nota="Ejercicios 13 a 15 corregidos por una persona"
          acento="var(--colun-verde-claro)"
        />
      </div>

      {(pendientes.length > 0 || sp.precorregidas) && (
        <section className="rounded-2xl border border-[var(--d360-border)] bg-white p-4 text-[13px]">
          {sp.precorregidas && (
            <p className="mb-3 rounded-lg bg-[var(--colun-verde-suave)] p-3 font-semibold text-[var(--colun-verde)]">
              La IA propuso puntajes para {sp.precorregidas} {sp.precorregidas === "1" ? "respuesta" : "respuestas"}
              {sp.fallas && sp.fallas !== "0" ? `; ${sp.fallas} no ${sp.fallas === "1" ? "respondió" : "respondieron"} y siguen pendientes` : ""}.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-2xl text-[var(--d360-ink-2)]">
              {pendientes.length ? (
                <>
                  <strong>{pendientes.length}</strong> {pendientes.length === 1 ? "respuesta enviada no tiene" : "respuestas enviadas no tienen"} puntaje en los
                  ejercicios 13 a 15. La IA puede proponer uno con la misma rúbrica: cuenta como <strong>preliminar</strong> en el
                  contraste hasta que alguien lo revise y lo guarde en la ficha. Procesa hasta 12 por clic.
                </>
              ) : (
                "Todas las respuestas enviadas tienen puntaje, preliminar o revisado."
              )}
            </p>
            {pendientes.length > 0 &&
              (editor ? (
                <form action={precorregirTodas}>
                  <button type="submit" className="colun-pildora">
                    ✦ Precorregir con IA ({Math.min(pendientes.length, 12)} de {pendientes.length})
                  </button>
                </form>
              ) : (
                <span className="text-[12px] text-[var(--d360-muted)]">Solo admin o gerente puede precorregir.</span>
              ))}
          </div>
        </section>
      )}

      <Seccion titulo="Respuestas enviadas" n={completas.length}>
        {completas.length === 0 ? (
          <p className="text-[13px] text-[var(--d360-muted)]">Todavía no hay evaluaciones de salida enviadas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="colun-tabla">
              <thead>
                <tr>
                  <th>Correo</th>
                  <th>Bloque cursado</th>
                  <th>Enviada</th>
                  <th className="colun-num">Casos</th>
                  <th>Corrección</th>
                  <th className="colun-num">Total</th>
                  <th>Nivel</th>
                </tr>
              </thead>
              <tbody>
                {orden.map(({ f, s }) => (
                  <tr key={f.id}>
                    <td>
                      <Link href={`/dashboard360/colun/salida/${f.id}`} className="font-semibold hover:text-[var(--colun-rojo)] hover:underline">
                        {f.correo}
                      </Link>
                      {f.participanteId === null && (
                        <span className="ml-1 text-[11px] text-[var(--d360-muted)]" title="El correo no está en la línea base">
                          · sin pareja
                          {posible.get(f.id) && (
                            <Link href={`/dashboard360/colun/salida/${f.id}#pareja`} className="ml-1 font-semibold text-[var(--colun-ambar)] hover:underline">
                              ¿correo mal escrito?
                            </Link>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap">{BLOQUE[f.respuestas.p2 as string] ?? "—"}</td>
                    <td className="whitespace-nowrap text-[12px]">{f.completadoEn ? FECHA.format(new Date(f.completadoEn)) : "—"}</td>
                    <td className="colun-num">{s.casosTotal}</td>
                    <td className="whitespace-nowrap text-[12px]">
                      {s.pendientes.length ? (
                        <Link href={`/dashboard360/colun/salida/${f.id}`} className="font-semibold text-[var(--colun-rojo)] hover:underline">
                          Sin puntaje ({3 - s.pendientes.length}/3)
                        </Link>
                      ) : s.preliminares.length ? (
                        <Link href={`/dashboard360/colun/salida/${f.id}`} className="font-semibold text-[var(--colun-ambar)] hover:underline">
                          Preliminar IA · revisar
                        </Link>
                      ) : (
                        "✓ Revisada"
                      )}
                    </td>
                    <td className="colun-num font-bold">{s.total ?? <span className="font-normal text-[var(--d360-muted)]">pendiente</span>}</td>
                    <td>{s.nivel ? <Etiqueta color={COLOR_NIVEL[s.nivel]}>{s.nivel}</Etiqueta> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Seccion>

      {enCurso.length > 0 && (
        <Seccion titulo="En curso, sin enviar" n={enCurso.length} bajada="Empezaron y no han enviado. Pueden retomar con el mismo correo.">
          <ul className="space-y-1 text-[13px]">
            {enCurso.map((f) => (
              <li key={f.id}>
                <span className="font-semibold">{f.correo}</span>
                <span className="text-[var(--d360-muted)]">
                  {" "}
                  · {Object.keys(f.respuestas).length} de 28 respondidas · última actividad {FECHA.format(new Date(f.actualizadoEn))}
                </span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}
    </div>
  );
}
