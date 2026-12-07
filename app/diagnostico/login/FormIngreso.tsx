"use client";

import { useActionState } from "react";
import { ingresar } from "@/lib/diagnostico/acciones";

export default function FormIngreso({ from }: { from: string }) {
  const [st, accion, pendiente] = useActionState(ingresar, {});
  return (
    <form action={accion}>
      <input type="hidden" name="from" value={from} />
      <div className="dg-field">
        <label className="dg-label" htmlFor="email">Correo</label>
        <input className="dg-input" id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div className="dg-field">
        <label className="dg-label" htmlFor="clave">Contraseña</label>
        <input className="dg-input" id="clave" name="clave" type="password" autoComplete="current-password" required />
      </div>
      {st.error && <div className="dg-alert dg-alert-bad">{st.error}</div>}
      <button className="dg-btn" style={{ width: "100%" }} disabled={pendiente}>
        {pendiente ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
