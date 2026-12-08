import Link from "next/link";
import { notFound } from "next/navigation";
import { generarInforme, guardarInforme, validarPropuesta } from "@/lib/diagnostico/acciones";
import { analisis, informes, oportunidad } from "@/lib/diagnostico/datos";
import { fechaHora } from "@/lib/diagnostico/etiquetas";
import { sesionRequerida } from "@/lib/diagnostico/sesion";
import BotonEnviar from "@/components/diagnostico/BotonEnviar";

export default async function Propuesta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, Number(id));
  if (!op) notFound();
  const a = await analisis(s.tenantId, op.id);
  if (!a) {
    return (
      <div className="dg-card">
        <p>No hay resultados todavía.</p>
        <Link href={`/diagnostico/${op.id}/instrumento`} className="dg-btn">Ir al instrumento</Link>
      </div>
    );
  }
  const { propuesta: p, activaciones } = a;
  const infs = await informes(a.aplicacion.id);
  const cliente = infs.find((x) => x.tipo === "cliente");
  const interno = infs.find((x) => x.tipo === "interno");

  return (
    <div className="dg-grid">
      <section className="dg-card">
        <div className="dg-row" style={{ marginBottom: 8 }}>
          <h2 className="dg-h2" style={{ margin: 0 }}>Señales del diagnóstico → decisiones formativas</h2>
          <span className="dg-spacer" />
          <Link href="/diagnostico/reglas" className="dg-btn dg-btn-sec dg-btn-sm">Editar reglas</Link>
        </div>
        <p className="dg-help">Reglas legibles y editables. Cada recomendación muestra la cifra que la originó. Umbrales provisorios para piloto.</p>
        <div className="dg-table-wrap">
          <table className="dg-table">
            <tbody>
              {activaciones.map((x) => (
                <tr key={x.regla.codigo} style={{ opacity: x.encendida ? 1 : 0.55 }}>
                  <td style={{ width: 110 }}>
                    <span className={`dg-chip ${x.encendida ? "dg-chip-warn" : "dg-chip-mute"}`}>{x.encendida ? "Encendida" : "No aplica"}</span>
                  </td>
                  <td>
                    <b>{x.regla.codigo} · {x.regla.senal}</b>
                    <div className="dg-small dg-mute">{x.motivo}</div>
                  </td>
                  <td>{x.regla.decision}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dg-card">
        <h2 className="dg-h2">Propuesta preliminar de programa</h2>
        <div className="dg-grid dg-grid-4" style={{ marginBottom: 16 }}>
          <div className="dg-kpi"><b>{p.horasRecomendadas} h</b><span>Recomendadas por el diagnóstico</span></div>
          <div className="dg-kpi"><b>{p.horasDisponibles ?? "—"} h</b><span>Disponibles según el levantamiento (A10)</span></div>
          <div className="dg-kpi" style={p.diferencia && p.diferencia > 0 ? { borderColor: "#f0d9a8", background: "#fdf6e8" } : undefined}>
            <b style={{ color: p.diferencia && p.diferencia > 0 ? "var(--warn)" : undefined }}>{p.diferencia === null ? "—" : `${p.diferencia > 0 ? "+" : ""}${p.diferencia} h`}</b>
            <span>{p.diferencia === null ? "Sin horas disponibles" : p.diferencia > 0 ? "Faltan horas: priorizar o ampliar" : p.diferencia < 0 ? "Quedan horas libres" : "Calza exacto"}</span>
          </div>
          <div className="dg-kpi"><b>{p.modulos.length}</b><span>Módulos</span></div>
        </div>
        {p.notas.map((n) => <div key={n} className="dg-alert dg-alert-warn">{n}</div>)}
        <div className="dg-table-wrap">
          <table className="dg-table">
            <thead><tr><th>Módulo</th><th>Objetivos de aprendizaje</th><th>Actividades</th><th>Evidencia esperada</th><th className="dg-num">Horas</th></tr></thead>
            <tbody>
              {p.modulos.map((m) => (
                <tr key={m.codigo}>
                  <td><b>{m.nombre}</b><div className="dg-small dg-mute">Por {m.codigo}: {m.motivo}</div></td>
                  <td><ul style={{ margin: 0, paddingLeft: 16 }}>{m.objetivos.map((o) => <li key={o}>{o}</li>)}</ul></td>
                  <td><ul style={{ margin: 0, paddingLeft: 16 }}>{m.actividades.map((o) => <li key={o}>{o}</li>)}</ul></td>
                  <td className="dg-small">{m.evidencia}</td>
                  <td className="dg-num"><b>{m.horas}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {p.rutas && (
          <p style={{ marginTop: 12 }}>
            <b>Rutas por nivel:</b> {p.rutas.map((r) => `${r.nivel} (${r.n} personas)`).join(" · ")}. Base común y actividades de distinta profundidad por ruta.
          </p>
        )}
        <p className="dg-help">Modalidad {op.levantamiento.a10?.modalidad || "—"} · grupos de hasta {op.levantamiento.a10?.tamanoGrupo ?? "—"} personas · {op.levantamiento.a10?.fechas || "fechas por definir"}. Enovus confirma la factibilidad comercial y pedagógica.</p>
      </section>

      <section className="dg-card">
        <div className="dg-row" style={{ marginBottom: 8 }}>
          <h2 className="dg-h2" style={{ margin: 0 }}>Informes</h2>
          <span className="dg-spacer" />
          <a className="dg-btn dg-btn-sm" href={`/api/diagnostico/${op.id}/presentacion`}>Descargar presentación (PowerPoint)</a>
          <form action={generarInforme.bind(null, op.id)}>
            <BotonEnviar className={`dg-btn ${cliente ? "dg-btn-sec" : "dg-btn-acc"} dg-btn-sm`} pendiente="La IA está redactando… (unos segundos)">
              {cliente ? "Volver a redactar con IA" : "Redactar informes con IA"}
            </BotonEnviar>
          </form>
        </div>
        <p className="dg-help">La IA redacta solo con las cifras calculadas y las reglas encendidas; nunca recibe nombres ni correos. Todo es editable antes de compartir.</p>
        {!cliente && <p className="dg-mute">Aún no se redacta el informe.</p>}
        {[cliente, interno].map((inf) =>
          inf ? (
            <form key={`${inf.tipo}-${new Date(inf.editadoEn ?? inf.createdAt).getTime()}`} action={guardarInforme.bind(null, op.id)} style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--m-line)" }}>
              <input type="hidden" name="tipo" value={inf.tipo} />
              <div className="dg-row" style={{ marginBottom: 10 }}>
                <b>{inf.tipo === "cliente" ? "Informe para el cliente · agregado, sin nombres" : "Insumo interno Enovus · segmentación y programa"}</b>
                <span className="dg-chip dg-chip-mute">{inf.modelo}</span>
                {inf.editadoEn && <span className="dg-chip">Editado {fechaHora(inf.editadoEn)}</span>}
                <span className="dg-spacer" />
                <a className="dg-btn dg-btn-sec dg-btn-sm" href={`/api/diagnostico/${op.id}/pdf?tipo=${inf.tipo}`} target="_blank" rel="noreferrer">Descargar PDF</a>
              </div>
              {inf.contenido.secciones.map((sec) => (
                <div className="dg-field" key={sec.id}>
                  <label className="dg-label">{sec.titulo}</label>
                  <textarea className="dg-textarea" name={`s:${sec.id}`} defaultValue={sec.texto} style={{ minHeight: 110 }} />
                </div>
              ))}
              <BotonEnviar className="dg-btn dg-btn-sm" pendiente="Guardando…">Guardar edición</BotonEnviar>
            </form>
          ) : null,
        )}
        {cliente && op.estado === "informe_generado" && (
          <form action={validarPropuesta.bind(null, op.id)} style={{ marginTop: 16 }}>
            <BotonEnviar className="dg-btn dg-btn-acc">Validar propuesta</BotonEnviar>
          </form>
        )}
        {op.estado === "propuesta_validada" && <div className="dg-alert dg-alert-info" style={{ marginTop: 16 }}>Propuesta validada por Enovus.</div>}
      </section>
    </div>
  );
}
