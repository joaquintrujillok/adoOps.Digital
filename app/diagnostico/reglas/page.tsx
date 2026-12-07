import { guardarRegla } from "@/lib/diagnostico/acciones";
import { reglas } from "@/lib/diagnostico/datos";
import { DESCRIPCION_PARAMETROS } from "@/lib/diagnostico/reglas";
import { sesionRequerida } from "@/lib/diagnostico/sesion";
import BotonEnviar from "@/components/diagnostico/BotonEnviar";

export default async function Reglas() {
  const s = await sesionRequerida();
  const rs = await reglas(s.tenantId);
  return (
    <main className="dg-wrap">
      <h1 className="dg-h1">Reglas formativas</h1>
      <p className="dg-sub">
        La tabla “señal del diagnóstico → decisión formativa”. Cambiar un umbral, un módulo o sus horas cambia la propuesta de todas las oportunidades de este
        tenant. Umbrales y horas son provisorios para el piloto; en la fase siguiente los aprueba el responsable metodológico.
      </p>
      {rs.map((r) => (
        <form key={r.id} action={guardarRegla.bind(null, r.id)} className="dg-card">
          <div className="dg-row" style={{ marginBottom: 10 }}>
            <b>{r.codigo}</b>
            <input className="dg-input" name="senal" defaultValue={r.senal} style={{ flex: 1, minWidth: 220, fontWeight: 600 }} />
            <label className="dg-check"><input type="checkbox" name="activa" defaultChecked={r.activa} /> Activa</label>
          </div>
          <div className="dg-grid dg-grid-2">
            <div>
              {Object.entries(r.parametros).map(([k, v]) => (
                <div className="dg-field" key={k}>
                  <label className="dg-label">{k}<span className="dg-help">{DESCRIPCION_PARAMETROS[r.tipo]?.[k] ?? ""}</span></label>
                  <input className="dg-input" name={`p:${k}`} defaultValue={String(v)} readOnly={k === "dimension"} />
                </div>
              ))}
              <div className="dg-field">
                <label className="dg-label">Decisión formativa</label>
                <textarea className="dg-textarea" name="decision" defaultValue={r.decision} />
              </div>
            </div>
            <div>
              <div className="dg-row">
                <div className="dg-field" style={{ flex: 1 }}><label className="dg-label">Módulo</label><input className="dg-input" name="modulo_nombre" defaultValue={r.modulo.nombre} /></div>
                <div className="dg-field" style={{ width: 90 }}><label className="dg-label">Horas</label><input className="dg-input" type="number" min={0} step={0.5} name="modulo_horas" defaultValue={r.modulo.horas} /></div>
              </div>
              <div className="dg-field"><label className="dg-label">Objetivos <span className="dg-help">Uno por línea.</span></label><textarea className="dg-textarea" name="modulo_objetivos" defaultValue={r.modulo.objetivos.join("\n")} /></div>
              <div className="dg-field"><label className="dg-label">Actividades <span className="dg-help">Una por línea.</span></label><textarea className="dg-textarea" name="modulo_actividades" defaultValue={r.modulo.actividades.join("\n")} /></div>
              <div className="dg-field"><label className="dg-label">Evidencia esperada</label><input className="dg-input" name="modulo_evidencia" defaultValue={r.modulo.evidencia} /></div>
            </div>
          </div>
          <BotonEnviar className="dg-btn dg-btn-sm" pendiente="Guardando…">Guardar {r.codigo}</BotonEnviar>
        </form>
      ))}
    </main>
  );
}
