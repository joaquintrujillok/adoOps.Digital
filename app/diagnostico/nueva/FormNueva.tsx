"use client";

import { useActionState } from "react";
import { crearOportunidad } from "@/lib/diagnostico/acciones";

export default function FormNueva() {
  const [st, accion, pendiente] = useActionState(crearOportunidad, {});
  return (
    <form action={accion}>
      <div className="dg-field">
        <label className="dg-label" htmlFor="cliente">Cliente</label>
        <input className="dg-input" id="cliente" name="cliente" required placeholder="Nombre de la empresa" />
      </div>
      <div className="dg-field">
        <label className="dg-label" htmlFor="contacto">Contacto</label>
        <input className="dg-input" id="contacto" name="contacto" placeholder="Nombre y cargo de la contraparte" />
      </div>
      <div className="dg-field">
        <label className="dg-label" htmlFor="objetivo">Objetivo formativo</label>
        <textarea className="dg-textarea" id="objetivo" name="objetivo" placeholder="Qué necesita lograr el cliente con la formación" />
      </div>
      <div className="dg-field">
        <label className="dg-label" htmlFor="dominio">Dominio</label>
        <select className="dg-select" id="dominio" name="dominio" defaultValue="IA generativa">
          <option value="IA generativa">IA generativa</option>
          <option disabled>Herramientas y procesos (próximamente)</option>
        </select>
      </div>
      {st.error && <div className="dg-alert dg-alert-bad">{st.error}</div>}
      <button className="dg-btn" disabled={pendiente}>{pendiente ? "Creando…" : "Crear y pasar al levantamiento"}</button>
    </form>
  );
}
