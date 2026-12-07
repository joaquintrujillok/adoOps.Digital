// Sesión del panel del vendedor (/diagnostico).
//
// Mismo formato de token que el resto del repo (`body.mac`, HMAC-SHA256,
// base64url) para que `proxy.ts` lo verifique sin saber nada de diagnóstico.
// La cookie lleva el tenant: es lo que segrega los datos en cada consulta.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import type { RolDiag } from "@/db/diag";

const COOKIE = "diag_session";
const MAX_AGE = 60 * 60 * 12;

export interface SesionDiag {
  userId: number;
  tenantId: number;
  nombre: string;
  email: string;
  rol: RolDiag;
}

interface Firmado extends SesionDiag {
  exp: number;
}

function secreto(): string {
  const s = process.env.DIAG_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("DIAG_SESSION_SECRET no está definida o tiene menos de 32 caracteres");
  return s;
}

function firmar(p: Firmado): string {
  const body = Buffer.from(JSON.stringify(p)).toString("base64url");
  const mac = createHmac("sha256", secreto()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

function verificar(token: string): Firmado | null {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const esperado = createHmac("sha256", secreto()).update(body).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as Firmado;
    if (typeof p.exp !== "number" || Date.now() > p.exp || typeof p.tenantId !== "number") return null;
    return p;
  } catch {
    return null;
  }
}

export function hashClave(plano: string): string {
  const sal = randomBytes(16);
  return `scrypt$${sal.toString("base64url")}$${scryptSync(plano, sal, 64).toString("base64url")}`;
}

export function verificarClave(plano: string, guardado: string): boolean {
  const [algo, salB64, hashB64] = guardado.split("$");
  if (algo !== "scrypt" || !salB64 || !hashB64) return false;
  const esperado = Buffer.from(hashB64, "base64url");
  const real = scryptSync(plano, Buffer.from(salB64, "base64url"), esperado.length);
  return esperado.length === real.length && timingSafeEqual(esperado, real);
}

export async function crearSesion(s: SesionDiag): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, firmar({ ...s, exp: Date.now() + MAX_AGE * 1000 }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE,
    path: "/",
  });
}

export async function leerSesion(): Promise<SesionDiag | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  const p = t ? verificar(t) : null;
  if (!p) return null;
  const { exp: _exp, ...s } = p;
  return s;
}

/** Para páginas y acciones: sin sesión válida, al login. El proxy ya filtra, esto es la segunda línea. */
export async function sesionRequerida(): Promise<SesionDiag> {
  const s = await leerSesion();
  if (!s) redirect("/diagnostico/login");
  return s;
}

export async function cerrarSesion(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
