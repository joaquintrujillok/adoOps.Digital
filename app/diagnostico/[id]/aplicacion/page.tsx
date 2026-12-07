import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { cerrarAplicacion } from "@/lib/diagnostico/acciones";
import { aplicacionActual, oportunidad, respuestas } from "@/lib/diagnostico/datos";
import { fechaCorta, fechaHora } from "@/lib/diagnostico/etiquetas";
import { sesionRequerida } from "@/lib/diagnostico/sesion";
import BotonEnviar from "@/components/diagnostico/BotonEnviar";
import Refrescar from "./Refrescar";

export default async function Aplicacion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, Number(id));
  if (!op) notFound();
  const app = await aplicacionActual(op.id);
  if (!app?.publicado || !app.codigo) {
    return (
      <div className="dg-card">
        <p>El instrumento aún no está publicado.</p>
        <Link className="dg-btn" href={`/diagnostico/${op.id}/instrumento`}>Ir al instrumento</Link>
      </div>
    );
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "www.adoops.digital";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const url = `${proto}://${host}/d/${app.codigo}`;
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 220 });

  const filas = await respuestas(app.id);
  const completos = filas.filter((r) => r.completa).length;
  const cobertura = app.invitados ? Math.round((100 * completos) / app.invitados) : 0;
  const ultimas = [...filas].sort((a, b) => +b.createdAt - +a.createdAt).slice(0, 12);
  const abierta = !app.cerradaEn;

  return (
    <div className="dg-grid">
      <div className="dg-grid dg-grid-4">
        <div className="dg-kpi"><b>{app.invitados}</b><span>Invitados</span></div>
        <div className="dg-kpi"><b>{filas.length}</b><span>Iniciados</span></div>
        <div className="dg-kpi"><b>{completos}</b><span>Completos · {cobertura} % de cobertura</span></div>
        <div className="dg-kpi"><b style={{ fontSize: 20 }}>{app.cierre ? fechaCorta(`${app.cierre}T12:00:00`) : "—"}</b><span>{abierta ? "Fecha de cierre" : `Cerrado ${fechaHora(app.cerradaEn)}`}</span></div>
      </div>

      <div className="dg-grid dg-grid-2">
        <section className="dg-card">
          <h2 className="dg-h2">Enlace para los participantes</h2>
          <div className="dg-row" style={{ alignItems: "flex-start" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="Código QR del enlace" width={160} height={160} style={{ borderRadius: 8, border: "1px solid var(--m-line)" }} />
            <div style={{ flex: 1, minWidth: 200 }}>
              <div className="dg-input" style={{ wordBreak: "break-all", background: "var(--m-soft)" }}>{url}</div>
              <p className="dg-help" style={{ marginTop: 8 }}>
                Versión {app.version} · identificación por {app.publicado.identificacion === "correo" ? "correo" : "seudónimo"} · alternativas en orden aleatorio por persona · “No sé” en todos los casos.
              </p>
              <div className="dg-row">
                <a className="dg-btn dg-btn-sec dg-btn-sm" href={url} target="_blank" rel="noreferrer">Abrir como participante</a>
                {abierta && (
                  <form action={cerrarAplicacion.bind(null, op.id)}>
                    <BotonEnviar className="dg-btn dg-btn-sm" pendiente="Cerrando…">Cerrar y ver resultados</BotonEnviar>
                  </form>
                )}
                {!abierta && <Link className="dg-btn dg-btn-sm" href={`/diagnostico/${op.id}/resultados`}>Ver resultados</Link>}
              </div>
            </div>
          </div>
        </section>

        <section className="dg-card">
          <div className="dg-row" style={{ marginBottom: 8 }}>
            <h2 className="dg-h2" style={{ margin: 0 }}>Últimas respuestas</h2>
            <span className="dg-spacer" />
            {abierta && <Refrescar />}
          </div>
          <div className="dg-table-wrap">
            <table className="dg-table">
              <tbody>
                {ultimas.map((r) => (
                  <tr key={r.id}>
                    <td>{r.identificador}{r.ficticio && <span className="dg-chip dg-chip-warn" style={{ marginLeft: 6 }}>Ficticia</span>}</td>
                    <td>{r.completa ? <span className="dg-chip dg-chip-ok">Completa</span> : <span className="dg-chip dg-chip-mute">En curso · {Object.keys(r.respuestas).length} resp.</span>}</td>
                    <td className="dg-mute dg-small">{fechaHora(r.completadaEn ?? r.createdAt)}</td>
                  </tr>
                ))}
                {!ultimas.length && <tr><td className="dg-mute">Todavía nadie ha abierto el enlace.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
