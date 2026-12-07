import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ChipModulo from "@/components/ChipModulo";
import { Logo, estiloMarca } from "@/components/diagnostico/Marca";
import { estaAbierta, porCodigo } from "@/lib/diagnostico/datos";
import Formulario from "./Formulario";
import "@/components/diagnostico/diag.css";

// Formulario público del diagnóstico, con la marca del tenant dueño de la
// aplicación. Lo único que se le pasa al cliente es el código, la marca y
// textos de portada: el instrumento llega recién al iniciar, ya proyectado
// sin claves (lib/diagnostico/acciones-participante.ts).

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ codigo: string }> }): Promise<Metadata> {
  const { codigo } = await params;
  const f = await porCodigo(codigo);
  return {
    title: f ? `Diagnóstico · ${f.tenant.marca.nombre}` : "Diagnóstico",
    robots: { index: false, follow: false },
  };
}

export default async function PaginaParticipante({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const f = await porCodigo(codigo);
  if (!f) notFound();
  const pub = f.app.publicado!;
  const cerrado = !estaAbierta(f.app);
  const total = pub.contexto.length + pub.items.length + (pub.ejercicio ? 1 : 0);
  return (
    <div className="dg dgp" style={estiloMarca(f.tenant.marca)}>
      <header className="dgp-head">
        <span className="dg-logo"><Logo marca={f.tenant.marca} /></span>
      </header>
      <Formulario
        codigo={f.app.codigo!}
        cerrado={cerrado}
        portada={{ instruccion: pub.instruccion, finalidad: pub.finalidad, identificacion: pub.identificacion, total }}
      />
      <ChipModulo id="diagnostico-participante" />
    </div>
  );
}
