// Colún · Evaluación de salida: avance de las respuestas y cola de corrección.

import Link from "next/link";
import { Cifra, Etiqueta, Seccion } from "@/components/colun/piezas";
import { requireSession } from "@/lib/dashboard360/auth.actions";
import { COLOR_NIVEL } from "@/lib/colun/pagina";
import { puntuar } from "@/lib/colun/salida";
import { listarSalida } from "@/lib/colun/salida-datos";
import { PREGUNTA_POR_ID } from "@/lib/colun/instrumento-salida";
import { url } from "@/lib/site";

const FECHA = new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeStyle: "short", timeZone: "America/Santiago" });
const BLOQUE: Record<string, string> = Object.fromEntries(
  PREGUNTA_POR_ID.get("p2")!.opciones!.map((o) => [o.valor, o.texto.split(" · ")[0]]),
);

export default async function SalidaColun() {
  await requireSession();
  const filas = await listarSalida();
  const enlace = url("/colun/salida");
  const completas = filas.filter((f) => f.estado === "completa");
  const conPuntaje = completas.map((f) => ({ f, s: puntuar(f.respuestas, f.correccion) }));
  const pendientes = conPuntaje.filter((x) => x.s.pendientes.length > 0);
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
          etiqueta="Pendientes de corrección"
          valor={String(pendientes.length)}
          nota="Ejercicios 13 a 15 sin puntaje: su total es «pendiente»"
          acento="var(--colun-ambar)"
        />
        <Cifra
          etiqueta="Corregidas"
          valor={String(completas.length - pendientes.length)}
          nota="Con total y nivel de salida"
          acento="var(--colun-verde-claro)"
        />
      </div>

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
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap">{BLOQUE[f.respuestas.p2 as string] ?? "—"}</td>
                    <td className="whitespace-nowrap text-[12px]">{f.completadoEn ? FECHA.format(new Date(f.completadoEn)) : "—"}</td>
                    <td className="colun-num">{s.casosTotal}</td>
                    <td className="whitespace-nowrap text-[12px]">
                      {s.pendientes.length ? (
                        <Link href={`/dashboard360/colun/salida/${f.id}`} className="font-semibold text-[var(--colun-rojo)] hover:underline">
                          Corregir ({3 - s.pendientes.length}/3)
                        </Link>
                      ) : (
                        "✓ Corregida"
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
