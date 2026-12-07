import Link from "next/link";
import { notFound } from "next/navigation";
import { UMBRALES } from "@/lib/diagnostico/config";
import { analisis, oportunidad } from "@/lib/diagnostico/datos";
import { sesionRequerida } from "@/lib/diagnostico/sesion";

const COLOR_NIVEL = ["#c0392b", "var(--m-acc)", "var(--m-pri)", "#1f8a4c"];

function Barra({ etiqueta, pct, clase = "", valor }: { etiqueta: React.ReactNode; pct: number; clase?: string; valor?: string }) {
  return (
    <div className="dg-bar">
      <div>{etiqueta}</div>
      <div className="dg-bar-track"><div className={`dg-bar-fill ${clase}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>
      <div className="dg-bar-val">{valor ?? `${pct} %`}</div>
    </div>
  );
}

export default async function Resultados({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, Number(id));
  if (!op) notFound();
  const a = await analisis(s.tenantId, op.id);
  if (!a) {
    return (
      <div className="dg-card">
        <p>No hay una versión publicada todavía.</p>
        <Link href={`/diagnostico/${op.id}/instrumento`} className="dg-btn">Ir al instrumento</Link>
      </div>
    );
  }
  const ag = a.agregado;
  const pub = a.aplicacion.publicado;
  const seguridad = pub.dimensiones.find((d) => d.alerta_independiente);
  const segDim = ag.dimensiones.find((d) => d.id === seguridad?.id);
  const ctx = (pid: string) => ag.contexto.find((c) => c.id === pid);
  const maxMatriz = Math.max(1, ...ag.declarado.flatMap((d) => d.porNivel));

  return (
    <div className="dg-grid">
      {!a.aplicacion.cerradaEn && (
        <div className="dg-alert dg-alert-info">La aplicación sigue abierta: estos resultados son parciales y cambian con cada respuesta.</div>
      )}
      {ag.avisoCobertura && (
        <div className="dg-alert dg-alert-warn">
          <b>Cobertura insuficiente para concluir.</b> {ag.avisoCobertura}{" "}
          <span className="dg-small">(Umbral: {Math.round(UMBRALES.coberturaMinima * 100)} % de cobertura y al menos {UMBRALES.respuestasMinimas} respuestas, configurable en lib/diagnostico/config.ts.)</span>
        </div>
      )}

      <div className="dg-grid dg-grid-4">
        <div className="dg-kpi"><b>{ag.completos}<span style={{ fontSize: 16, color: "var(--m-mute)" }}> / {ag.invitados}</span></b><span>Respuestas válidas sobre invitados · {Math.round(ag.cobertura * 100)} % de cobertura</span></div>
        <div className="dg-kpi"><b>{ag.totalPromedio ?? "—"}</b><span>Puntaje promedio (mediana {ag.totalMediana ?? "—"})</span></div>
        <div className="dg-kpi" style={segDim && ag.seguridad.pct > 0 ? { borderColor: "#f2c0ba", background: "#fdf3f2" } : undefined}>
          <b style={{ color: ag.seguridad.pct > 0 ? "var(--bad)" : undefined }}>{ag.seguridad.pct} %</b>
          <span>Con alerta de seguridad ({ag.seguridad.n} personas)</span>
        </div>
        <div className="dg-kpi"><b>{ag.sobredeclaranPct} %</b><span>Declaran autonomía alta y quedan en {pub.niveles[0]?.nombre}</span></div>
      </div>

      <div className="dg-grid dg-grid-2">
        <section className="dg-card">
          <h2 className="dg-h2">Distribución por nivel</h2>
          <div className="dg-stack" style={{ marginBottom: 12 }}>
            {ag.niveles.map((n, k) => n.n > 0 && (
              <div key={n.nombre} style={{ width: `${n.pct}%`, background: COLOR_NIVEL[k % COLOR_NIVEL.length] }} title={`${n.nombre}: ${n.n}`}>{n.pct >= 8 ? `${Math.round(n.pct)} %` : ""}</div>
            ))}
          </div>
          {ag.niveles.map((n, k) => {
            const def = pub.niveles.find((x) => x.nombre === n.nombre);
            return (
              <div key={n.nombre} style={{ display: "grid", gridTemplateColumns: "10px 1fr auto", gap: "0 10px", alignItems: "baseline", padding: "4px 0" }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: COLOR_NIVEL[k % COLOR_NIVEL.length] }} />
                <span>
                  <b>{n.nombre}</b> <span className="dg-mute dg-small">{def?.min}–{def?.max} · {def?.ruta}</span>
                </span>
                <span style={{ whiteSpace: "nowrap" }}>{n.n} ({n.pct} %)</span>
              </div>
            );
          })}
          <p className="dg-help" style={{ marginTop: 10 }}>
            Dispersión: el nivel más frecuente concentra el {ag.nivelMayoritarioPct} % del grupo. Cortes ilustrativos para piloto, no validados.
          </p>
        </section>

        <section className="dg-card">
          <h2 className="dg-h2">Logro por dimensión</h2>
          {ag.dimensiones.map((d) => (
            <Barra key={d.id} etiqueta={<>{d.nombre}{d.alerta && <span className="dg-chip dg-chip-bad" style={{ marginLeft: 6 }}>alerta</span>}</>} pct={d.pct} clase={d.pct < 60 ? "bad" : ""} />
          ))}
          <p className="dg-help" style={{ marginTop: 10 }}>100 × puntos obtenidos / máximo aplicable. Total = suma ponderada ({pub.dimensiones.map((d) => d.peso).join("/")}).</p>
          {segDim && (
            <div className="dg-alert dg-alert-bad" style={{ marginTop: 12, marginBottom: 0 }}>
              <b>Seguridad como alerta independiente:</b> {ag.seguridad.n} de {ag.completos} personas ({ag.seguridad.pct} %) quedan bajo {UMBRALES.alertaSeguridadPct} % en {segDim.nombre}, aunque su puntaje total sea alto.
            </div>
          )}
        </section>
      </div>

      <section className="dg-card">
        <h2 className="dg-h2">Declarado frente a demostrado</h2>
        <p className="dg-help">Autonomía declarada (P4) cruzada con el nivel que demuestran los casos. Lo declarado no suma puntaje.</p>
        <div className="dg-table-wrap">
          <table className="dg-table dg-matriz">
            <thead>
              <tr><th style={{ textAlign: "left" }}>Autonomía declarada</th>{pub.niveles.map((n) => <th key={n.nombre}>{n.nombre}</th>)}</tr>
            </thead>
            <tbody>
              {[...ag.declarado].reverse().map((d) => (
                <tr key={d.autonomia}>
                  <td style={{ textAlign: "left" }}>{d.autonomia}</td>
                  {d.porNivel.map((v, k) => {
                    const alerta = d.ordinal >= 3 && k === 0 && v > 0;
                    return (
                      <td key={k} className="calor" style={{ background: alerta ? "#fbe9e7" : `color-mix(in srgb, var(--m-pri) ${Math.round((70 * v) / maxMatriz)}%, white)`, color: alerta ? "var(--bad)" : v / maxMatriz > 0.55 ? "#fff" : undefined }}>
                        {v || ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ag.sobredeclaran.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <b>Declaran mucho y demuestran poco ({ag.sobredeclaran.length})</b> <span className="dg-chip dg-chip-mute">uso interno · no va al informe del cliente</span>
            <div className="dg-table-wrap">
              <table className="dg-table" style={{ marginTop: 6 }}>
                <tbody>
                  {ag.sobredeclaran.map((p) => (
                    <tr key={p.id}><td>{p.identificador}</td><td className="dg-mute">{p.autonomia}</td><td className="dg-num">{p.total}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <div className="dg-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))" }}>
        {["P2", "P4", "P3", "P5"].map((pid) => {
          const c = ctx(pid);
          if (!c) return null;
          return (
            <section className="dg-card" key={pid}>
              <h2 className="dg-h2">{c.enunciado}</h2>
              {c.opciones.map((o) => (
                <Barra key={o.texto} etiqueta={o.texto} pct={ag.completos ? Math.round((100 * o.n) / ag.completos) : 0} clase="acc" valor={`${o.n}`} />
              ))}
            </section>
          );
        })}
      </div>

      <section className="dg-card">
        <h2 className="dg-h2">Segmentación por área</h2>
        {ag.segmentos.length ? (
          <div className="dg-table-wrap">
            <table className="dg-table">
              <thead><tr><th>Área</th><th className="dg-num">n</th><th className="dg-num">Promedio</th>{pub.niveles.map((n) => <th key={n.nombre} className="dg-num">{n.nombre}</th>)}</tr></thead>
              <tbody>
                {ag.segmentos.map((g) => (
                  <tr key={g.nombre}><td>{g.nombre}</td><td className="dg-num">{g.n}</td><td className="dg-num">{g.promedio}</td>{g.niveles.map((v, k) => <td key={k} className="dg-num">{v}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="dg-mute">Ningún área alcanza el mínimo para mostrarse.</p>
        )}
        <p className="dg-help" style={{ marginTop: 8 }}>
          Solo se muestran áreas con {UMBRALES.grupoMinimoSegmento} o más respuestas, para no exponer a personas en el informe agregado.
          {ag.segmentosOcultos > 0 && ` ${ag.segmentosOcultos} área(s) quedan ocultas por tamaño.`}
        </p>
      </section>

      <div className="dg-row">
        <Link href={`/diagnostico/${op.id}/propuesta`} className="dg-btn dg-btn-acc">Ver recomendación formativa →</Link>
      </div>
    </div>
  );
}
