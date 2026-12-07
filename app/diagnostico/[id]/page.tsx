import { notFound, redirect } from "next/navigation";
import { oportunidad } from "@/lib/diagnostico/datos";
import { sesionRequerida } from "@/lib/diagnostico/sesion";

/** La oportunidad abre en el paso que corresponde a su estado. */
export default async function Oportunidad({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await sesionRequerida();
  const op = await oportunidad(s.tenantId, Number(id));
  if (!op) notFound();
  const paso: Record<string, string> = {
    borrador: op.levantamiento.a11 ? "instrumento" : "levantamiento",
    en_revision: "instrumento",
    publicado: "aplicacion",
    recopilando: "aplicacion",
    cerrado: "resultados",
    informe_generado: "propuesta",
    propuesta_validada: "propuesta",
  };
  redirect(`/diagnostico/${op.id}/${paso[op.estado]}`);
}
