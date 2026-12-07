import Link from "next/link";
import { oportunidades } from "@/lib/diagnostico/datos";
import { CLASE_ESTADO, ETIQUETA_ESTADO, fechaCorta } from "@/lib/diagnostico/etiquetas";
import { sesionRequerida } from "@/lib/diagnostico/sesion";

export default async function Cartera() {
  const s = await sesionRequerida();
  const ops = await oportunidades(s.tenantId);
  return (
    <main className="dg-wrap">
      <div className="dg-row" style={{ marginBottom: 20 }}>
        <div>
          <h1 className="dg-h1">Oportunidades</h1>
          <p className="dg-sub" style={{ margin: 0 }}>Cada oportunidad es un diagnóstico: levantamiento, instrumento adaptado, aplicación, resultados y propuesta.</p>
        </div>
        <span className="dg-spacer" />
        <Link href="/diagnostico/nueva" className="dg-btn dg-btn-acc">+ Nueva oportunidad</Link>
      </div>
      <div className="dg-card" style={{ padding: 0 }}>
        <div className="dg-table-wrap">
          <table className="dg-table">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Estado</th>
                <th>Dominio</th>
                <th className="dg-num">Respuestas</th>
                <th>Cierre</th>
                <th>Actualizada</th>
              </tr>
            </thead>
            <tbody>
              {ops.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/diagnostico/${o.id}`}>{o.cliente}</Link>
                    {o.ficticio && <span className="dg-chip dg-chip-warn" style={{ marginLeft: 8 }}>Ficticia</span>}
                    <div className="dg-mute dg-small">{o.contacto}</div>
                  </td>
                  <td><span className={`dg-chip ${CLASE_ESTADO[o.estado]}`}>{ETIQUETA_ESTADO[o.estado]}</span></td>
                  <td>{o.dominio}</td>
                  <td className="dg-num">
                    {o.aplicacion?.publicado ? `${o.completos} / ${o.aplicacion.invitados}` : "—"}
                  </td>
                  <td>{o.aplicacion?.cierre ? fechaCorta(`${o.aplicacion.cierre}T12:00:00`) : "—"}</td>
                  <td className="dg-mute">{fechaCorta(o.updatedAt)}</td>
                </tr>
              ))}
              {!ops.length && (
                <tr>
                  <td colSpan={6} className="dg-mute" style={{ padding: 24, textAlign: "center" }}>Aún no hay oportunidades.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
