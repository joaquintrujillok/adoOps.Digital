import { sesionRequerida } from "@/lib/diagnostico/sesion";
import FormNueva from "./FormNueva";

export default async function Nueva() {
  await sesionRequerida();
  return (
    <main className="dg-wrap" style={{ maxWidth: 640 }}>
      <h1 className="dg-h1">Nueva oportunidad</h1>
      <p className="dg-sub">Lo mínimo para empezar. El resto se completa en el levantamiento comercial.</p>
      <div className="dg-card">
        <FormNueva />
      </div>
    </main>
  );
}
