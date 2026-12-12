// Colún · descarga del contraste en Excel (por defecto) o CSV (?formato=csv),
// con los mismos filtros de la vista. Datos nominales: detrás del proxy, con la
// sesión pedida acá y, además, solo para cuentas que tienen el módulo Colún (el
// proxy revisa la cuenta en las páginas, no en la API).

import { NextResponse, type NextRequest } from "next/server";
import { resolverCuenta, tieneModulo } from "@/lib/cuentas";
import { requireSession } from "@/lib/dashboard360/auth.actions";
import { filtrar } from "@/lib/colun/agregados";
import { emparejar, filtrarPares, OPCIONES_BLOQUE } from "@/lib/colun/contraste";
import { csv, tablaCompleta, tablaContraste, tablaRespuestas } from "@/lib/colun/exportar";
import { datosColun, leerFiltros } from "@/lib/colun/pagina";
import { listarSalida } from "@/lib/colun/salida-datos";
import { libroXlsx } from "@/lib/colun/xlsx";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sesion = await requireSession();
  if (!tieneModulo(resolverCuenta(sesion.cuenta, sesion.cuentas), "colun"))
    return NextResponse.json({ error: "Tu cuenta no tiene acceso a Colún" }, { status: 403 });

  const [{ todos, config }, filas] = await Promise.all([datosColun(), listarSalida()]);
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const filtros = leerFiltros(sp);
  const ps = filtrar(todos, filtros);
  const bloque = OPCIONES_BLOQUE.find((b) => b.id === sp.bloque) ?? OPCIONES_BLOQUE[0];
  const pares = filtrarPares(emparejar(todos, filas), ps, ps.length < todos.length, { gerencia: filtros.gerencia, bloque: bloque.id });

  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
  const cabeceras = (tipo: string, ext: string) => ({
    "Content-Type": tipo,
    "Content-Disposition": `attachment; filename="colun-contraste-${hoy}.${ext}"`,
    "Cache-Control": "no-store",
  });

  if (sp.formato === "csv")
    return new Response(csv(tablaCompleta(pares, config.matriz)), { headers: cabeceras("text/csv; charset=utf-8", "csv") });

  const libro = libroXlsx([
    { nombre: "Contraste", filas: tablaContraste(pares, config.matriz), anchos: [32, 10, 32, 26, 26, 30] },
    {
      nombre: "Respuestas",
      filas: tablaRespuestas(pares),
      anchos: tablaRespuestas([])[0].map((t, i) => (i === 0 ? 32 : /^P(13|14|15|21|23|28)\./.test(String(t)) ? 60 : 28)),
    },
    {
      nombre: "Léeme",
      anchos: [34, 90],
      filas: [
        ["Dato", "Detalle"],
        ["Fecha de descarga", hoy],
        ["Evaluaciones de cierre incluidas", pares.length],
        ["Con pareja en la línea base", pares.filter((x) => x.p).length],
        ["Bloque cursado", bloque.nombre],
        ["Gerencia", filtros.gerencia ?? "Todas"],
        ["Nivel inicial", filtros.nivel ?? "Todos"],
        ["Corte de fecha de la línea base", filtros.corte === "4nov" ? "Antes del 4-nov" : filtros.corte === "11nov" ? "Antes del 11-nov" : "Todas las respuestas"],
        ["Puntaje de cierre", "Preliminar (IA): propuesta sin revisión humana. Revisado: una persona confirmó los ejercicios 13 a 15. Pendiente: sin puntaje, el total queda vacío."],
        ["Celdas vacías", "Sin dato: la persona no está en la línea base, no respondió o falta corregir. Nunca equivale a cero."],
        ["Alcance", "No hay grupo de comparación: un cambio no prueba que lo causó el programa. Uso, tiempos y mejoras son declarados."],
        ["Uso de los datos", "Contiene datos personales de trabajadores de Colún. No compartir fuera del equipo del programa."],
      ],
    },
  ]);
  return new Response(libro, {
    headers: cabeceras("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx"),
  });
}
