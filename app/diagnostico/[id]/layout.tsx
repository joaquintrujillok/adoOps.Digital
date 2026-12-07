import Link from "next/link";
import { notFound } from "next/navigation";
import { ESTADOS_OPORTUNIDAD } from "@/db/diag";
import { oportunidad } from "@/lib/diagnostico/datos";
import { ETIQUETA_ESTADO } from "@/lib/diagnostico/etiquetas";
import { sesionRequerida } from "@/lib/diagnostico/sesion";
import Pestanas from "./Pestanas";

export default async function LayoutOportunidad({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, Number(id));
  if (!op) notFound();
  const i = ESTADOS_OPORTUNIDAD.indexOf(op.estado);
  return (
    <main className="dg-wrap">
      <Link href="/diagnostico" className="dg-mute dg-small" style={{ textDecoration: "none" }}>← Oportunidades</Link>
      <div className="dg-row" style={{ marginTop: 6 }}>
        <h1 className="dg-h1" style={{ margin: 0 }}>{op.cliente}</h1>
        {op.ficticio && <span className="dg-chip dg-chip-warn">Datos ficticios</span>}
      </div>
      <div className="dg-mute">{op.dominio}{op.contacto ? ` · ${op.contacto}` : ""}</div>
      <div className="dg-estados" aria-label="Estado de la oportunidad">
        {ESTADOS_OPORTUNIDAD.map((e, k) => (
          <span key={e} className={`dg-estado ${k < i ? "hecho" : k === i ? "actual" : ""}`}>{ETIQUETA_ESTADO[e]}</span>
        ))}
      </div>
      <Pestanas id={op.id} />
      {children}
    </main>
  );
}
