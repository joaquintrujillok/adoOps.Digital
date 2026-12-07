"use client";

import { useActionState, useState } from "react";
import type { ResultadoLevantamiento } from "@/lib/diagnostico/acciones";
import type { Levantamiento } from "@/lib/diagnostico/tipos";

const HERRAMIENTAS = ["Microsoft Copilot", "ChatGPT", "Gemini", "Claude", "IA integrada en sistemas propios"];
const EXPERIENCIA = ["Sin experiencia", "Heterogénea", "Inicial", "Intermedia", "Avanzada"];
const COMPETENCIAS = [
  "Fundamentos e instrucciones",
  "Aplicación a tareas",
  "Evaluación crítica de resultados",
  "Seguridad y uso responsable",
  "Uso de asistentes",
  "Automatización",
  "Análisis de información",
  "Diseño de soluciones",
];
const RIESGOS = ["Información sensible", "Autorizaciones", "Uso externo", "Regulación", "Otros"];

function Bloque({ id, titulo, oblig, children }: { id: string; titulo: string; oblig?: boolean; children: React.ReactNode }) {
  return (
    <section className="dg-card">
      <h2 className="dg-h2">
        <span className="dg-mute" style={{ fontWeight: 600, marginRight: 6 }}>{id}</span>
        {titulo} {oblig && <span className="dg-chip" style={{ marginLeft: 6 }}>Obligatoria</span>}
      </h2>
      {children}
    </section>
  );
}

/** A05–A07 y A09: se permite "no definido", con alerta y sin asumir nada. */
function NoDefinido({ k, activo, set }: { k: string; activo: boolean; set: (v: boolean) => void }) {
  return (
    <>
      <label className="dg-check" style={{ marginBottom: 10 }}>
        <input type="checkbox" name={`${k}_nodef`} checked={activo} onChange={(e) => set(e.target.checked)} /> No definido / el cliente no sabe
      </label>
      {activo && (
        <div className="dg-alert dg-alert-warn">
          Queda como no definido. La plataforma no asumirá {k === "a06" ? "herramientas ni accesos" : k === "a09" ? "políticas ni restricciones" : "este dato"}
          {k === "a06" && ": los casos se redactan agnósticos a la herramienta"}.
        </div>
      )}
    </>
  );
}

export default function FormLevantamiento({
  lev,
  accion,
  bloqueado,
}: {
  lev: Levantamiento;
  accion: (p: ResultadoLevantamiento, f: FormData) => Promise<ResultadoLevantamiento>;
  bloqueado: boolean;
}) {
  const [st, enviar, pendiente] = useActionState(accion, {});
  const yaGuardado = Boolean(lev.a11);
  const [nd, setNd] = useState({
    a05: yaGuardado && lev.a05 === null,
    a06: yaGuardado && lev.a06 === null,
    a07: yaGuardado && lev.a07 === null,
    a09: yaGuardado && lev.a09 === null,
  });
  const set = (k: keyof typeof nd) => (v: boolean) => setNd((x) => ({ ...x, [k]: v }));
  const comp = new Set(lev.a08?.competencias ?? []);
  const herr = new Set(lev.a06?.herramientas ?? []);
  const otrasHerr = (lev.a06?.herramientas ?? []).filter((h) => !HERRAMIENTAS.includes(h));
  const ries = new Set(lev.a09?.riesgos ?? []);

  return (
    <form action={enviar} className="dg-grid">
      <fieldset disabled={bloqueado} style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 16 }}>
        {bloqueado && <div className="dg-alert dg-alert-info">El instrumento ya está publicado. Para cambiar el levantamiento, reabre con cambios desde la pestaña Instrumento.</div>}

        <Bloque id="A01" titulo="¿Quién es el cliente y cuál es la oportunidad?" oblig>
          <div className="dg-grid dg-grid-2">
            <div className="dg-field"><label className="dg-label">Empresa</label><input className="dg-input" name="a01_empresa" defaultValue={lev.a01?.empresa} required /></div>
            <div className="dg-field"><label className="dg-label">Contacto</label><input className="dg-input" name="a01_contacto" defaultValue={lev.a01?.contacto} /></div>
            <div className="dg-field"><label className="dg-label">Nombre de la iniciativa</label><input className="dg-input" name="a01_iniciativa" defaultValue={lev.a01?.iniciativa} /></div>
            <div className="dg-field"><label className="dg-label">Industria</label><input className="dg-input" name="a01_industria" defaultValue={lev.a01?.industria} required placeholder="Ej.: retail, educación, agroindustria" /></div>
          </div>
        </Bloque>

        <Bloque id="A02" titulo="¿Qué necesita lograr el cliente?" oblig>
          <div className="dg-field"><label className="dg-label">Objetivo principal</label><textarea className="dg-textarea" name="a02_objetivo" defaultValue={lev.a02?.objetivo} required /></div>
          <div className="dg-field">
            <label className="dg-label">Hasta tres resultados esperados <span className="dg-help">Uno por línea.</span></label>
            <textarea className="dg-textarea" name="a02_resultados" defaultValue={(lev.a02?.resultados ?? []).join("\n")} />
          </div>
        </Bloque>

        <Bloque id="A03" titulo="¿Qué temática solicita?" oblig>
          <div className="dg-checks">
            <label className="dg-check"><input type="radio" name="a03_tematica" value="IA generativa" defaultChecked /> IA generativa</label>
            <label className="dg-check"><input type="radio" disabled /> Herramientas o procesos · próximamente</label>
          </div>
        </Bloque>

        <Bloque id="A04" titulo="¿Quiénes participarán?" oblig>
          <div className="dg-grid dg-grid-2">
            <div className="dg-field">
              <label className="dg-label">Áreas, roles o funciones <span className="dg-help">Una por línea. Serán las opciones de la pregunta de área.</span></label>
              <textarea className="dg-textarea" name="a04_roles" defaultValue={(lev.a04?.roles ?? []).join("\n")} required />
            </div>
            <div>
              <div className="dg-field"><label className="dg-label">Cantidad estimada</label><input className="dg-input" type="number" min={1} name="a04_cantidad" defaultValue={lev.a04?.cantidad ?? ""} required /></div>
              <div className="dg-field"><label className="dg-label">Grupos, si existen</label><input className="dg-input" name="a04_grupos" defaultValue={lev.a04?.grupos} /></div>
            </div>
          </div>
        </Bloque>

        <Bloque id="A05" titulo="¿Qué tareas o procesos quieren mejorar?">
          <NoDefinido k="a05" activo={nd.a05} set={set("a05")} />
          {!nd.a05 && (
            <div className="dg-field">
              <label className="dg-label">Hasta tres ejemplos concretos <span className="dg-help">Uno por línea. Se usan para contextualizar los casos.</span></label>
              <textarea className="dg-textarea" name="a05_tareas" defaultValue={(lev.a05?.tareas ?? []).join("\n")} placeholder={"el informe semanal de ventas\nla respuesta a reclamos de clientes"} />
            </div>
          )}
        </Bloque>

        <Bloque id="A06" titulo="¿Qué herramientas tienen disponibles?">
          <NoDefinido k="a06" activo={nd.a06} set={set("a06")} />
          {!nd.a06 && (
            <>
              <div className="dg-checks" style={{ marginBottom: 12 }}>
                {HERRAMIENTAS.map((h) => (
                  <label key={h} className="dg-check"><input type="checkbox" name="a06_herramientas" value={h} defaultChecked={herr.has(h)} /> {h}</label>
                ))}
              </div>
              <div className="dg-grid dg-grid-2">
                <div className="dg-field"><label className="dg-label">Otras</label><input className="dg-input" name="a06_otras" defaultValue={otrasHerr.join("; ")} /></div>
                <div className="dg-field"><label className="dg-label">Licencias, accesos y restricciones</label><input className="dg-input" name="a06_accesos" defaultValue={lev.a06?.accesos} /></div>
              </div>
            </>
          )}
        </Bloque>

        <Bloque id="A07" titulo="¿Qué experiencia previa conoce el cliente?">
          <p className="dg-help">Hipótesis del cliente: no altera el puntaje.</p>
          <NoDefinido k="a07" activo={nd.a07} set={set("a07")} />
          {!nd.a07 && (
            <div className="dg-checks">
              {EXPERIENCIA.map((e) => (
                <label key={e} className="dg-check"><input type="radio" name="a07_experiencia" value={e} defaultChecked={lev.a07?.experiencia === e} /> {e}</label>
              ))}
            </div>
          )}
        </Bloque>

        <Bloque id="A08" titulo="¿Qué competencias desea priorizar?" oblig>
          <p className="dg-help">Elige hasta tres.</p>
          <Competencias inicial={comp} />
          <div className="dg-field" style={{ marginTop: 12 }}><label className="dg-label">Otra</label><input className="dg-input" name="a08_otra" defaultValue={lev.a08?.otra} /></div>
        </Bloque>

        <Bloque id="A09" titulo="¿Existen políticas o riesgos relevantes?">
          <NoDefinido k="a09" activo={nd.a09} set={set("a09")} />
          {!nd.a09 && (
            <>
              <div className="dg-checks" style={{ marginBottom: 12 }}>
                {RIESGOS.map((r) => (
                  <label key={r} className="dg-check"><input type="checkbox" name="a09_riesgos" value={r} defaultChecked={ries.has(r)} /> {r}</label>
                ))}
              </div>
              <div className="dg-field"><label className="dg-label">Detalle</label><input className="dg-input" name="a09_detalle" defaultValue={lev.a09?.detalle} /></div>
            </>
          )}
        </Bloque>

        <Bloque id="A10" titulo="¿Qué restricciones tiene el programa?" oblig>
          <div className="dg-grid dg-grid-2">
            <div className="dg-field">
              <label className="dg-label">Horas disponibles <span className="dg-help">La propuesta se contrasta contra este número.</span></label>
              <input className="dg-input" type="number" min={1} name="a10_horas" list="horas-tipicas" defaultValue={lev.a10?.horas ?? ""} required />
              <datalist id="horas-tipicas"><option value="6" /><option value="12" /><option value="24" /></datalist>
            </div>
            <div className="dg-field">
              <label className="dg-label">Modalidad</label>
              <select className="dg-select" name="a10_modalidad" defaultValue={lev.a10?.modalidad ?? ""} required>
                <option value="" disabled>Elegir</option>
                <option>Presencial</option>
                <option>En línea</option>
                <option>Híbrida</option>
              </select>
            </div>
            <div className="dg-field"><label className="dg-label">Fechas</label><input className="dg-input" name="a10_fechas" defaultValue={lev.a10?.fechas} /></div>
            <div className="dg-field"><label className="dg-label">Dispositivos</label><input className="dg-input" name="a10_dispositivos" defaultValue={lev.a10?.dispositivos} /></div>
            <div className="dg-field"><label className="dg-label">Tamaño máximo por grupo</label><input className="dg-input" type="number" min={1} name="a10_tamano" defaultValue={lev.a10?.tamanoGrupo ?? ""} /></div>
          </div>
        </Bloque>

        <Bloque id="A11" titulo="¿Qué profundidad requiere el diagnóstico?" oblig>
          <div className="dg-checks">
            <label className="dg-check"><input type="radio" name="a11_profundidad" value="breve" disabled /> Breve · 8–10 min · próximamente</label>
            <label className="dg-check"><input type="radio" name="a11_profundidad" value="estandar" defaultChecked={lev.a11?.profundidad !== "profunda"} /> Estándar · 10–15 min · 15 preguntas</label>
            <label className="dg-check"><input type="radio" name="a11_profundidad" value="profunda" defaultChecked={lev.a11?.profundidad === "profunda"} /> Profunda · 25–30 min · + ejercicio con rúbrica</label>
          </div>
          <p className="dg-help" style={{ marginTop: 8 }}>La versión breve espera la definición de su núcleo equivalente. En la profunda, el ejercicio queda pendiente de corrección y no suma al puntaje.</p>
        </Bloque>

        <Bloque id="A12" titulo="¿Cómo se aplicará y reportará?" oblig>
          <div className="dg-grid dg-grid-2">
            <div className="dg-field"><label className="dg-label">Fecha de cierre</label><input className="dg-input" type="date" name="a12_cierre" defaultValue={lev.a12?.cierre} required /></div>
            <div className="dg-field">
              <label className="dg-label">Identificación del participante</label>
              <div className="dg-checks">
                <label className="dg-check"><input type="radio" name="a12_identificacion" value="correo" defaultChecked={lev.a12?.identificacion !== "seudonimo"} /> Correo</label>
                <label className="dg-check"><input type="radio" name="a12_identificacion" value="seudonimo" defaultChecked={lev.a12?.identificacion === "seudonimo"} /> Seudónimo</label>
              </div>
            </div>
            <div className="dg-field"><label className="dg-label">Grupos para reportar</label><input className="dg-input" name="a12_grupos" defaultValue={lev.a12?.grupos} /></div>
            <div className="dg-field">
              <label className="dg-label">Destinatarios autorizados <span className="dg-help">Se muestra al participante antes de empezar.</span></label>
              <input className="dg-input" name="a12_destinatarios" defaultValue={lev.a12?.destinatarios} required placeholder="el equipo de Enovus a cargo del programa" />
            </div>
          </div>
        </Bloque>

        {st.faltan?.length ? (
          <div className="dg-alert dg-alert-warn">Guardado, pero faltan obligatorias: {st.faltan.join(" · ")}.</div>
        ) : null}
        {st.error && <div className="dg-alert dg-alert-bad">{st.error}</div>}
        <div className="dg-row">
          <button className="dg-btn" disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar y configurar el instrumento →"}</button>
        </div>
      </fieldset>
    </form>
  );
}

function Competencias({ inicial }: { inicial: Set<string> }) {
  const [sel, setSel] = useState<Set<string>>(inicial);
  return (
    <div className="dg-checks">
      {COMPETENCIAS.map((c) => (
        <label key={c} className="dg-check">
          <input
            type="checkbox"
            name="a08_competencias"
            value={c}
            checked={sel.has(c)}
            disabled={!sel.has(c) && sel.size >= 3}
            onChange={(e) => {
              const n = new Set(sel);
              if (e.target.checked) n.add(c);
              else n.delete(c);
              setSel(n);
            }}
          />{" "}
          {c}
        </label>
      ))}
    </div>
  );
}
