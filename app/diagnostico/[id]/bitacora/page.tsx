import { notFound } from "next/navigation";
import { eventos, oportunidad } from "@/lib/diagnostico/datos";
import { fechaHora } from "@/lib/diagnostico/etiquetas";
import { sesionRequerida } from "@/lib/diagnostico/sesion";

const NOMBRE: Record<string, string> = {
  oportunidad_creada: "Oportunidad creada",
  levantamiento_guardado: "Levantamiento guardado",
  ia: "Llamada a IA",
  adaptacion_editada: "Adaptación editada por el vendedor",
  visto_bueno_metodologico: "Visto bueno metodológico",
  aplicacion_publicada: "Instrumento publicado",
  aplicacion_cerrada: "Aplicación cerrada",
  respuesta_completa: "Respuesta completa",
  reabierta: "Reabierta con cambios",
  informe_editado: "Informe editado",
  estado: "Cambio de estado",
};

export default async function Bitacora({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, Number(id));
  if (!op) notFound();
  const evs = await eventos(s.tenantId, op.id);
  const ia = evs.filter((e) => e.tipo === "ia");
  const tokens = ia.reduce((t, e) => t + Number(e.datos.tokensEntrada ?? 0) + Number(e.datos.tokensSalida ?? 0), 0);
  const usd = ia.reduce((t, e) => t + (typeof e.datos.costoUsd === "number" ? e.datos.costoUsd : 0), 0);
  const aprox = ia.some((e) => e.datos.costoAproximado);

  return (
    <div className="dg-grid">
      <div className="dg-grid dg-grid-4">
        <div className="dg-kpi"><b>{ia.length}</b><span>Llamadas a IA</span></div>
        <div className="dg-kpi"><b>{tokens.toLocaleString("es-CL")}</b><span>Tokens (entrada + salida)</span></div>
        <div className="dg-kpi"><b>{aprox ? "≈ " : ""}US$ {usd.toFixed(4)}</b><span>Costo de IA de esta oportunidad{aprox ? " (piso: tarifa de contexto corto)" : ""}</span></div>
        <div className="dg-kpi"><b>{evs.filter((e) => e.tipo === "respuesta_completa").length}</b><span>Respuestas completas registradas</span></div>
      </div>
      <section className="dg-card" style={{ padding: 0 }}>
        <div className="dg-table-wrap">
          <table className="dg-table">
            <thead><tr><th>Fecha</th><th>Evento</th><th>Detalle</th></tr></thead>
            <tbody>
              {evs.map((e) => (
                <tr key={e.id}>
                  <td className="dg-mute" style={{ whiteSpace: "nowrap" }}>{fechaHora(e.createdAt)}</td>
                  <td>{NOMBRE[e.tipo] ?? e.tipo}</td>
                  <td className="dg-small dg-mute">
                    {e.tipo === "ia"
                      ? `${e.datos.para} · ${e.datos.modelo ?? "sin modelo"} · ${Number(e.datos.tokensEntrada ?? 0)} + ${Number(e.datos.tokensSalida ?? 0)} tokens${typeof e.datos.costoUsd === "number" ? ` · US$ ${e.datos.costoUsd.toFixed(4)}` : ""}${e.datos.error ? ` · ${e.datos.error}` : ""}`
                      : Object.entries(e.datos).filter(([k]) => k !== "ficticio").map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`).join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
