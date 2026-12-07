import { NextResponse } from "next/server";
import { analisis, informes, MARCA_POR_DEFECTO, tenant } from "@/lib/diagnostico/datos";
import { pdfCliente, pdfInterno } from "@/lib/diagnostico/pdf";
import { leerSesion } from "@/lib/diagnostico/sesion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await leerSesion();
  if (!s) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { id } = await params;
  const tipo = new URL(req.url).searchParams.get("tipo") === "interno" ? "interno" : "cliente";
  const a = await analisis(s.tenantId, Number(id));
  if (!a) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const inf = (await informes(a.aplicacion.id)).find((x) => x.tipo === tipo);
  if (!inf) return NextResponse.json({ error: "Primero redacta el informe" }, { status: 409 });
  const marca = (await tenant(s.tenantId))?.marca ?? MARCA_POR_DEFECTO;
  const pdf = tipo === "cliente" ? await pdfCliente(marca, a, inf.contenido) : await pdfInterno(marca, a, inf.contenido);
  const nombre = `${tipo === "cliente" ? "Informe" : "Interno"}-${a.oportunidad.cliente.replace(/[^A-Za-z0-9]+/g, "-")}.pdf`;
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${nombre}"`, "Cache-Control": "no-store" },
  });
}
