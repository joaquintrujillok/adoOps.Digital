import { notFound } from "next/navigation";
import { guardarLevantamiento } from "@/lib/diagnostico/acciones";
import { aplicacionActual, oportunidad } from "@/lib/diagnostico/datos";
import { sesionRequerida } from "@/lib/diagnostico/sesion";
import FormLevantamiento from "./FormLevantamiento";

export default async function Levantamiento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, Number(id));
  if (!op) notFound();
  const app = await aplicacionActual(op.id);
  return (
    <>
      <p className="dg-sub">
        Cuestionario estándar del vendedor (Anexo A). Configura el diagnóstico; no se usa como evidencia de competencia. Obligatorias: A01–A04, A08 y A10–A12.
      </p>
      <FormLevantamiento lev={op.levantamiento} accion={guardarLevantamiento.bind(null, op.id)} bloqueado={Boolean(app?.publicado)} />
    </>
  );
}
