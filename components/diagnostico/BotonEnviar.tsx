"use client";

import { useFormStatus } from "react-dom";

/** Botón de envío que avisa mientras la acción corre (la IA puede tardar varios segundos). */
export default function BotonEnviar({
  children,
  pendiente,
  className = "dg-btn",
  disabled,
}: {
  children: React.ReactNode;
  pendiente?: string;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={disabled || pending} aria-busy={pending}>
      {pending ? pendiente ?? "Procesando…" : children}
    </button>
  );
}
