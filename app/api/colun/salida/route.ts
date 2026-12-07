// API pública de la evaluación de salida de Colún. La llama el formulario
// `/colun/salida`, sin sesión: la persona se identifica con su correo y el
// navegador guarda un token para retomar.
//
// POST { accion: "iniciar",  correo, token }
// POST { accion: "guardar",  correo, token, respuestas: { pN: valor, ... } }
// POST { accion: "terminar", correo, token }
//
// Nunca devuelve puntajes, la clave ni si el correo está en la línea base.

import { NextResponse } from "next/server";
import { guardar, iniciar, terminar, tokenValido } from "@/lib/colun/salida-datos";

export const dynamic = "force-dynamic";

const SIN_CACHE = { "Cache-Control": "no-store" };
/** Una evaluación completa pesa unos pocos KB; esto deja margen y corta abusos. */
const MAX_CUERPO = 64_000;

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const texto = await req.text();
    if (texto.length > MAX_CUERPO) return NextResponse.json({ error: "Solicitud demasiado grande." }, { status: 413 });
    body = JSON.parse(texto);
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }
  const { accion, correo, token } = body;
  if (typeof correo !== "string" || !tokenValido(token))
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });

  try {
    const r =
      accion === "iniciar"
        ? await iniciar(correo, token)
        : accion === "guardar"
          ? await guardar(correo, token, body.respuestas)
          : accion === "terminar"
            ? await terminar(correo, token)
            : ({ ok: false, error: "Acción desconocida.", status: 400 } as const);
    return r.ok
      ? NextResponse.json(r.valor, { headers: SIN_CACHE })
      : NextResponse.json({ error: r.error }, { status: r.status ?? 400, headers: SIN_CACHE });
  } catch (err) {
    console.error("[colun] salida API:", err);
    return NextResponse.json(
      { error: "No pudimos guardar en este momento. Revisa tu conexión e intenta de nuevo." },
      { status: 500, headers: SIN_CACHE },
    );
  }
}
