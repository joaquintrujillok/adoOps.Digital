import Link from "next/link";
import { notFound } from "next/navigation";
import {
  aprobarMetodologia,
  configurarInstrumento,
  enviarARevision,
  guardarAdaptacion,
  publicar,
  reabrir,
} from "@/lib/diagnostico/acciones";
import { aplicacionActual, instrumento, oportunidad } from "@/lib/diagnostico/datos";
import { fechaHora } from "@/lib/diagnostico/etiquetas";
import { aplicarAdaptacion, controlCalidad, corchetes, corchetesDe } from "@/lib/diagnostico/motor";
import { sesionRequerida } from "@/lib/diagnostico/sesion";
import BotonEnviar from "@/components/diagnostico/BotonEnviar";

/** Texto de la plantilla con los campos entre corchetes marcados. */
function Plantilla({ texto }: { texto: string }) {
  const partes = texto.split(/(\[[^\]]+\])/g);
  return <>{partes.map((p, i) => (/^\[[^\]]+\]$/.test(p) ? <span key={i} className="dg-ph">{p}</span> : p))}</>;
}

/** Texto adaptado: lo que vino de un corchete se resalta; un enunciado reescrito se resalta entero. */
function Adaptado({ plantilla, reescrito, valores }: { plantilla: string; reescrito?: string; valores: Record<string, string> }) {
  if (reescrito) return <span className="dg-mark">{reescrito}</span>;
  const partes = plantilla.split(/(\[[^\]]+\])/g);
  return (
    <>
      {partes.map((p, i) =>
        /^\[[^\]]+\]$/.test(p) ? (
          valores[p]?.trim() ? <span key={i} className="dg-mark">{valores[p]}</span> : <span key={i} className="dg-ph" style={{ background: "#fbe9e7", color: "#c0392b" }}>{p}</span>
        ) : (
          p
        ),
      )}
    </>
  );
}

export default async function Instrumento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, Number(id));
  if (!op) notFound();
  const app = await aplicacionActual(op.id);

  if (!op.levantamiento.a11) {
    return (
      <div className="dg-card">
        <p>Primero completa el levantamiento comercial: de ahí salen los textos que adaptan el instrumento.</p>
        <Link href={`/diagnostico/${op.id}/levantamiento`} className="dg-btn">Ir al levantamiento</Link>
      </div>
    );
  }

  if (!app?.adaptacion) {
    return (
      <div className="dg-card">
        <h2 className="dg-h2">Instrumento estándar · IA generativa</h2>
        <p>
          La IA propone el texto de cada campo entre corchetes y contextualiza los escenarios al rol y la industria del levantamiento. Las claves, los puntos,
          las dimensiones y los pesos no se tocan: los fija la plantilla metodológica.
        </p>
        {!op.levantamiento.a06 && <div className="dg-alert dg-alert-warn">El cliente no informó herramientas: los ítems quedarán agnósticos a la herramienta.</div>}
        <form action={configurarInstrumento.bind(null, op.id)}>
          <BotonEnviar className="dg-btn dg-btn-acc" pendiente="La IA está adaptando el instrumento… (unos segundos)">Proponer versión adaptada</BotonEnviar>
        </form>
      </div>
    );
  }

  const inst = await instrumento(app.instrumentoId);
  if (!inst) notFound();
  const base = inst.definicion;
  const prof = op.levantamiento.a11?.profundidad ?? "estandar";
  const pub = app.publicado ?? aplicarAdaptacion(base, app.adaptacion, op.levantamiento, prof);
  const qc = controlCalidad(base, pub, app.adaptacion);
  const bloqueos = qc.filter((c) => c.estado === "bloqueo");
  const advertencias = qc.filter((c) => c.estado === "advertencia");
  const publicada = Boolean(app.publicado);
  const puedePublicar = !publicada && !bloqueos.length && (!advertencias.length || Boolean(app.aprobadaEn));
  const ad = app.adaptacion;
  const campos = corchetesDe(base).filter((c) => c !== "[cliente]");
  const dim = Object.fromEntries(base.dimensiones.map((d) => [d.id, d]));

  return (
    <div className="dg-grid">
      <div className="dg-row">
        <span className="dg-chip">Versión {app.version}</span>
        <span className="dg-chip">{prof === "profunda" ? "Profunda · 15 preguntas + ejercicio" : "Estándar · 15 preguntas · 10–15 min"}</span>
        <span className="dg-chip dg-chip-mute">Plantilla {base.id} v{base.version}</span>
        {publicada ? <span className="dg-chip dg-chip-ok">Publicada {fechaHora(app.publicadaEn)}</span> : app.aprobadaEn ? <span className="dg-chip dg-chip-ok">Visto bueno metodológico {fechaHora(app.aprobadaEn)}</span> : null}
        <span className="dg-spacer" />
        {!publicada && (
          <form action={configurarInstrumento.bind(null, op.id)}>
            <BotonEnviar className="dg-btn dg-btn-sec dg-btn-sm" pendiente="Adaptando…">Volver a proponer con IA</BotonEnviar>
          </form>
        )}
        {publicada && (
          <>
            <Link href={`/diagnostico/${op.id}/aplicacion`} className="dg-btn dg-btn-sm">Ver aplicación</Link>
            <form action={reabrir.bind(null, op.id)}>
              <button className="dg-btn dg-btn-sec dg-btn-sm">Reabrir con cambios (versión {app.version + 1})</button>
            </form>
          </>
        )}
      </div>

      {/* Control de calidad */}
      <section className="dg-card">
        <h2 className="dg-h2">Control de calidad antes de publicar</h2>
        <ul className="dg-qc">
          {qc.map((c) => (
            <li key={c.id}>
              <span className={`dg-chip ${c.estado === "ok" ? "dg-chip-ok" : c.estado === "advertencia" ? "dg-chip-warn" : "dg-chip-bad"}`}>
                {c.estado === "ok" ? "OK" : c.estado === "advertencia" ? "Revisar" : "Bloquea"}
              </span>
              <div>
                <div>{c.titulo}</div>
                {c.detalle.map((d) => <div key={d} className="dg-mute dg-small">{d}</div>)}
              </div>
            </li>
          ))}
        </ul>
        {!publicada && (
          <div className="dg-row" style={{ marginTop: 14 }}>
            {bloqueos.length > 0 && <span className="dg-mute">Corrige lo que bloquea para poder publicar.</span>}
            {!bloqueos.length && advertencias.length > 0 && !app.aprobadaEn && op.estado !== "en_revision" && (
              <form action={enviarARevision.bind(null, op.id)}>
                <button className="dg-btn dg-btn-sec">Enviar a revisión metodológica</button>
              </form>
            )}
            {!bloqueos.length && advertencias.length > 0 && !app.aprobadaEn && op.estado === "en_revision" && (
              <form action={aprobarMetodologia.bind(null, op.id)}>
                <button className="dg-btn dg-btn-sec">Dar visto bueno metodológico</button>
                <span className="dg-mute dg-small" style={{ marginLeft: 8 }}>Demo: lo da el mismo usuario y queda en la bitácora.</span>
              </form>
            )}
          </div>
        )}
        {!publicada && (
          <form action={publicar.bind(null, op.id)} className="dg-row" style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--m-line)" }}>
            <label>
              <span className="dg-label">Invitados</span>
              <input className="dg-input" type="number" min={1} name="invitados" defaultValue={op.levantamiento.a04?.cantidad ?? ""} style={{ width: 110 }} />
            </label>
            <label>
              <span className="dg-label">Cierre</span>
              <input className="dg-input" type="date" name="cierre" defaultValue={op.levantamiento.a12?.cierre} />
            </label>
            <span className="dg-spacer" />
            <BotonEnviar className="dg-btn dg-btn-acc" disabled={!puedePublicar} pendiente="Publicando…">Publicar y generar enlace</BotonEnviar>
          </form>
        )}
      </section>

      <form action={guardarAdaptacion.bind(null, op.id)} className="dg-grid">
        <fieldset disabled={publicada} style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 16 }}>
          <section className="dg-card">
            <h2 className="dg-h2">Campos entre corchetes</h2>
            <p className="dg-help">Propuestos por {Object.values(ad.origen).includes("ia") || Object.keys(ad.enunciados).length ? "la IA" : "el levantamiento"}. Editables: son contexto, no competencia.</p>
            <div className="dg-grid dg-grid-2">
              {campos.map((c) => (
                <div className="dg-field" key={c}>
                  <label className="dg-label"><span className="dg-ph">{c}</span></label>
                  <input className="dg-input" name={`v:${c}`} defaultValue={ad.valores[c] ?? ""} />
                </div>
              ))}
            </div>
          </section>

          <section className="dg-card">
            <h2 className="dg-h2">Opciones de contexto (sin puntaje)</h2>
            <div className="dg-grid dg-grid-2">
              {(["P1", "P3", "P5"] as const).map((pid) => {
                const p = base.contexto.find((x) => x.id === pid);
                if (!p) return null;
                return (
                  <div className="dg-field" key={pid}>
                    <label className="dg-label">{pid} · {p.enunciado}<span className="dg-help">Una por línea. Se suman a: {p.opciones.filter((o) => !o.startsWith("[")).join(", ")}.</span></label>
                    <textarea className="dg-textarea" name={`o:${pid}`} defaultValue={(ad.opcionesContexto[pid] ?? []).join("\n")} />
                  </div>
                );
              })}
            </div>
          </section>

          <section className="dg-card">
            <div className="dg-row" style={{ marginBottom: 12 }}>
              <h2 className="dg-h2" style={{ margin: 0 }}>Casos: plantilla y versión adaptada</h2>
              <span className="dg-spacer" />
              <span className="dg-small"><span className="dg-mark">resaltado</span> = cambió respecto de la plantilla</span>
            </div>
            {base.items.map((b) => {
              const p = pub.items.find((x) => x.id === b.id)!;
              const reescrito = ad.enunciados[b.id];
              return (
                <div key={b.id} style={{ padding: "14px 0", borderTop: "1px solid var(--m-line)" }}>
                  <div className="dg-row" style={{ marginBottom: 8 }}>
                    <b>{b.id}</b>
                    <span className="dg-chip dg-chip-mute">{dim[b.dimension]?.nombre}</span>
                    <span className="dg-lock">🔒 {b.puntos} pts · clave {b.clave} · dimensión y peso fijos</span>
                    {ad.origen[b.id] === "ia" && <span className="dg-chip">Contextualizado por IA</span>}
                    {ad.origen[b.id] === "vendedor" && <span className="dg-chip">Editado por el vendedor</span>}
                  </div>
                  <div className="dg-par">
                    <div>
                      <div className="dg-small dg-mute">Plantilla</div>
                      <div><Plantilla texto={b.enunciado} /></div>
                    </div>
                    <div>
                      <div className="dg-small dg-mute">Versión adaptada</div>
                      <div><Adaptado plantilla={b.enunciado} reescrito={reescrito} valores={ad.valores} /></div>
                    </div>
                  </div>
                  <ol type="A" style={{ margin: "8px 0 0", paddingLeft: 22 }}>
                    {Object.entries(p.opciones).map(([l, t]) => (
                      <li key={l} className={l === b.clave ? "" : "dg-mute"} style={{ fontWeight: l === b.clave ? 600 : 400 }}>
                        {t} {l === b.clave && <span className="dg-chip dg-chip-ok" style={{ marginLeft: 4 }}>clave</span>}
                      </li>
                    ))}
                  </ol>
                  {!publicada && (
                    <textarea
                      className="dg-textarea"
                      name={`e:${b.id}`}
                      defaultValue={reescrito ?? ""}
                      placeholder="Escenario contextualizado (opcional). Vacío = plantilla con los campos de arriba."
                      style={{ marginTop: 8, minHeight: 48 }}
                    />
                  )}
                  {reescrito && corchetes(reescrito).length > 0 && <div className="dg-small dg-mute">Usa {corchetes(reescrito).join(", ")}</div>}
                </div>
              );
            })}
          </section>

          {pub.ejercicio && (
            <section className="dg-card">
              <h2 className="dg-h2">Ejercicio del módulo profundo</h2>
              <p>{pub.ejercicio.consigna_adaptada}</p>
              <p className="dg-help">Rúbrica 0–4 en {pub.ejercicio.criterios.length} criterios (máx. {pub.ejercicio.max}). Queda pendiente de corrección y no suma al puntaje: Nelson pide integrarlo solo con ponderación explícita.</p>
            </section>
          )}

          {!publicada && (
            <div className="dg-row">
              <BotonEnviar className="dg-btn" pendiente="Guardando…">Guardar cambios</BotonEnviar>
              <span className="dg-mute dg-small">Guardar quita el visto bueno metodológico si lo había: el texto cambió.</span>
            </div>
          )}
        </fieldset>
      </form>
    </div>
  );
}
