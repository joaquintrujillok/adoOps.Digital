import type { Metadata } from "next";
import Link from "next/link";
import ChipModulo from "@/components/ChipModulo";
import { Logo, estiloMarca } from "@/components/diagnostico/Marca";
import { salir } from "@/lib/diagnostico/acciones";
import { MARCA_POR_DEFECTO, tenant } from "@/lib/diagnostico/datos";
import { leerSesion } from "@/lib/diagnostico/sesion";
import "@/components/diagnostico/diag.css";

// Panel del vendedor del motor de diagnóstico, con la marca del tenant de la
// sesión. Es un demo: ver las filas "diagnostico*" en lib/modulos.ts.

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await leerSesion();
  const t = s ? await tenant(s.tenantId) : null;
  return { title: `${t?.marca.nombre ?? "Diagnóstico"} · Diagnóstico formativo`, robots: { index: false, follow: false } };
}

export default async function LayoutDiagnostico({ children }: { children: React.ReactNode }) {
  const s = await leerSesion();
  const t = s ? await tenant(s.tenantId) : null;
  const marca = t?.marca ?? MARCA_POR_DEFECTO;
  return (
    <div className="dg" style={estiloMarca(marca)}>
      <header className="dg-top">
        <div className="dg-top-in">
          <Link href="/diagnostico" className="dg-logo">
            <Logo marca={marca} />
            <small>Diagnóstico formativo</small>
          </Link>
          {s && (
            <nav>
              <Link href="/diagnostico">Oportunidades</Link>
              <Link href="/diagnostico/reglas">Reglas formativas</Link>
              <span style={{ opacity: 0.6 }}>{s.nombre}</span>
              <form action={salir}>
                <button type="submit">Salir</button>
              </form>
            </nav>
          )}
        </div>
      </header>
      {children}
      <ChipModulo id="diagnostico" />
    </div>
  );
}
