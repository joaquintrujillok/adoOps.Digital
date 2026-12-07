// Colún · exportación de la tabla de personas filtrada, en CSV.
// Detrás del proxy (/api/dashboard360) y, además, con la sesión pedida acá.

import { NextRequest } from "next/server";
import { datosColun, leerFiltros } from "@/lib/colun/pagina";
import { filtrar } from "@/lib/colun/agregados";
import { csvPersonas, tablaPersonas } from "@/lib/colun/personas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { todos, config } = await datosColun();
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const ps = tablaPersonas(filtrar(todos, leerFiltros(sp)), sp.q ?? "", sp.orden ?? "total", sp.dir ?? "");
  const fecha = new Date().toISOString().slice(0, 10);
  return new Response(csvPersonas(ps, config.matriz), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="colun-linea-base-personas-${fecha}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
