import { NextResponse } from "next/server";
import { analisis, MARCA_POR_DEFECTO, tenant } from "@/lib/diagnostico/datos";
import { presentacionCliente } from "@/lib/diagnostico/presentacion";
import { leerSesion } from "@/lib/diagnostico/sesion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Presentación para el cliente (.pptx). Solo cifras agregadas: los
// participantes se descartan antes de armarla.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await leerSesion();
  if (!s) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { id } = await params;
  const a = await analisis(s.tenantId, Number(id));
  if (!a) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const { participantes: _fuera, ...agregado } = a;
  void _fuera;
  const marca = (await tenant(s.tenantId))?.marca ?? MARCA_POR_DEFECTO;
  const buf = await presentacionCliente(marca, agregado, { nombre: s.nombre, email: s.email });
  const nombre = `Diagnostico-${a.oportunidad.cliente.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "-")}.pptx`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}
