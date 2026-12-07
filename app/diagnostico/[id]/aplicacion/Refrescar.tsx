"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Durante la reunión las respuestas entran en vivo: la vista se refresca sola cada 5 s. */
export default function Refrescar() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [router]);
  return <span className="dg-mute dg-small">Se actualiza cada 5 s</span>;
}
