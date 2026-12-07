"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PESTANAS = [
  ["levantamiento", "1 · Levantamiento"],
  ["instrumento", "2 · Instrumento"],
  ["aplicacion", "3 · Aplicación"],
  ["resultados", "4 · Resultados"],
  ["propuesta", "5 · Propuesta e informe"],
  ["bitacora", "Bitácora"],
] as const;

export default function Pestanas({ id }: { id: number }) {
  const ruta = usePathname();
  return (
    <nav className="dg-tabs">
      {PESTANAS.map(([seg, txt]) => (
        <Link key={seg} href={`/diagnostico/${id}/${seg}`} className={`dg-tab ${ruta.endsWith(`/${seg}`) ? "activa" : ""}`}>
          {txt}
        </Link>
      ))}
    </nav>
  );
}
