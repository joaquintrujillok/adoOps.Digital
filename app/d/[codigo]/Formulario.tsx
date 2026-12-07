"use client";

import { useEffect, useMemo, useState } from "react";
import { finalizar, iniciar, reanudar, responder } from "@/lib/diagnostico/acciones-participante";
import { NO_SE, type InstrumentoParticipante, type Respuestas } from "@/lib/diagnostico/tipos";

type Paso =
  | { tipo: "contexto"; id: string; enunciado: string; opciones: string[]; multiple: boolean; max?: number; excluyente?: string }
  | { tipo: "caso"; id: string; enunciado: string; opciones: { letra: string; texto: string }[]; noSe: boolean }
  | { tipo: "ejercicio"; id: string; enunciado: string };

function pasosDe(i: InstrumentoParticipante): Paso[] {
  return [
    ...i.contexto.map((p) => ({
      tipo: "contexto" as const,
      id: p.id,
      enunciado: p.enunciado,
      opciones: p.opciones,
      multiple: p.tipo === "seleccion_multiple",
      max: p.max,
      excluyente: p.excluyente,
    })),
    ...i.items.map((it) => ({ tipo: "caso" as const, id: it.id, enunciado: it.enunciado, opciones: it.opciones, noSe: it.no_se })),
    ...(i.ejercicio ? [{ tipo: "ejercicio" as const, id: i.ejercicio.id, enunciado: i.ejercicio.consigna }] : []),
  ];
}

const clave = (codigo: string) => `diag:${codigo}`;

export default function Formulario({
  codigo,
  cerrado,
  portada,
}: {
  codigo: string;
  cerrado: boolean;
  portada: { instruccion: string; finalidad: string; identificacion: "correo" | "seudonimo"; total: number };
}) {
  const [token, setToken] = useState<string | null>(null);
  const [inst, setInst] = useState<InstrumentoParticipante | null>(null);
  const [resp, setResp] = useState<Respuestas>({});
  const [i, setI] = useState(0);
  const [ident, setIdent] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [fin, setFin] = useState(false);

  // Retomar si esta persona ya había empezado en este navegador.
  useEffect(() => {
    if (cerrado) return;
    const t = typeof window !== "undefined" ? localStorage.getItem(clave(codigo)) : null;
    if (!t) return;
    reanudar(codigo, t).then((r) => {
      if (r.ok) {
        setToken(r.token);
        setInst(r.instrumento);
        setResp(r.respuestas);
        const ps = pasosDe(r.instrumento);
        const primero = ps.findIndex((p) => r.respuestas[p.id] === undefined);
        setI(primero < 0 ? ps.length - 1 : primero);
      } else {
        localStorage.removeItem(clave(codigo));
        if (r.error) setError(r.error);
      }
    });
  }, [codigo, cerrado]);

  const pasos = useMemo(() => (inst ? pasosDe(inst) : []), [inst]);
  const paso = pasos[i];

  async function empezar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCargando(true);
    const r = await iniciar(codigo, ident);
    setCargando(false);
    if (!r.ok) return setError(r.error);
    localStorage.setItem(clave(codigo), r.token);
    setToken(r.token);
    setInst(r.instrumento);
    setResp(r.respuestas);
  }

  async function guardar(id: string, valor: string | string[], avanzar: boolean) {
    setResp((x) => ({ ...x, [id]: valor }));
    if (!token) return;
    const r = await responder(token, id, valor);
    if (!r.ok) setError("No pudimos guardar tu respuesta. Revisa tu conexión e inténtalo de nuevo.");
    else {
      setError("");
      if (avanzar) setTimeout(() => setI((k) => Math.min(k + 1, pasos.length - 1)), 180);
    }
  }

  async function terminar() {
    if (!token) return;
    setCargando(true);
    const r = await finalizar(token);
    setCargando(false);
    if (r.ok) {
      localStorage.removeItem(clave(codigo));
      setFin(true);
    } else if (r.faltan?.length) {
      const k = pasos.findIndex((p) => p.id === r.faltan![0]);
      if (k >= 0) setI(k);
      setError("Falta responder esta pregunta. Si no sabes, elige “No sé”.");
    } else setError("No pudimos enviar tus respuestas. Inténtalo de nuevo.");
  }

  if (cerrado) return <Caja><h1 className="dgp-q">Este diagnóstico ya cerró.</h1><p className="dg-mute">Gracias por tu interés.</p></Caja>;

  if (fin)
    return (
      <Caja>
        <h1 className="dgp-q">¡Listo, gracias!</h1>
        <p>Tus respuestas quedaron registradas. Se usarán para adaptar el programa de formación a las necesidades del grupo.</p>
        <p className="dg-mute">Este diagnóstico no entrega una nota individual.</p>
      </Caja>
    );

  // Portada
  if (!inst || !paso) {
    return (
      <Caja>
        <div className="dgp-paso">Diagnóstico · {portada.total} preguntas · 10 a 15 minutos</div>
        <h1 className="dgp-q">{portada.instruccion}</h1>
        <div className="dgp-aviso">{portada.finalidad}</div>
        <form onSubmit={empezar}>
          <label className="dg-label" htmlFor="ident">{portada.identificacion === "correo" ? "Tu correo de trabajo" : "Un seudónimo (no uses tu nombre)"}</label>
          <input
            id="ident"
            className="dg-input"
            style={{ fontSize: 16, padding: 12 }}
            type={portada.identificacion === "correo" ? "email" : "text"}
            autoComplete={portada.identificacion === "correo" ? "email" : "off"}
            value={ident}
            onChange={(e) => setIdent(e.target.value)}
            required
          />
          {error && <div className="dg-alert dg-alert-bad" style={{ marginTop: 12 }}>{error}</div>}
          <div className="dgp-nav"><button className="dg-btn" disabled={cargando}>{cargando ? "Cargando…" : "Comenzar"}</button></div>
        </form>
      </Caja>
    );
  }

  const valor = resp[paso.id];
  const respondida = valor !== undefined && (Array.isArray(valor) ? valor.length > 0 : String(valor).trim() !== "");
  const ultimo = i === pasos.length - 1;
  const bloque = paso.tipo === "contexto" ? "Sobre ti" : paso.tipo === "caso" ? "Casos" : "Ejercicio";

  return (
    <>
      <div className="dgp-prog"><div style={{ width: `${(100 * (i + (respondida ? 1 : 0))) / pasos.length}%` }} /></div>
      <Caja>
        <div className="dgp-paso">{bloque} · {i + 1} de {pasos.length}</div>
        <h1 className="dgp-q">{paso.enunciado}</h1>

        {paso.tipo === "contexto" && !paso.multiple &&
          paso.opciones.map((o) => (
            <button key={o} type="button" className={`dgp-op ${valor === o ? "sel" : ""}`} onClick={() => guardar(paso.id, o, true)}>
              <span className="tic" /> {o}
            </button>
          ))}

        {paso.tipo === "contexto" && paso.multiple && (
          <>
            <p className="dg-mute" style={{ marginTop: -10 }}>{paso.max ? `Elige hasta ${paso.max}.` : "Puedes elegir varias."}</p>
            {paso.opciones.map((o) => {
              const sel = Array.isArray(valor) && valor.includes(o);
              return (
                <button
                  key={o}
                  type="button"
                  className={`dgp-op multi ${sel ? "sel" : ""}`}
                  onClick={() => {
                    const prev = Array.isArray(valor) ? valor : [];
                    let n = sel ? prev.filter((x) => x !== o) : [...prev, o];
                    if (!sel && paso.excluyente) n = o === paso.excluyente ? [o] : n.filter((x) => x !== paso.excluyente);
                    if (paso.max && n.length > paso.max) return;
                    guardar(paso.id, n, false);
                  }}
                >
                  <span className="tic" /> {o}
                </button>
              );
            })}
          </>
        )}

        {paso.tipo === "caso" && (
          <>
            {paso.opciones.map((o) => (
              <button key={o.letra} type="button" className={`dgp-op ${valor === o.letra ? "sel" : ""}`} onClick={() => guardar(paso.id, o.letra, true)}>
                <span className="tic" /> {o.texto}
              </button>
            ))}
            {paso.noSe && (
              <button type="button" className={`dgp-op nose ${valor === NO_SE ? "sel" : ""}`} onClick={() => guardar(paso.id, NO_SE, true)}>
                <span className="tic" /> No sé
              </button>
            )}
          </>
        )}

        {paso.tipo === "ejercicio" && (
          <textarea
            className="dg-textarea"
            style={{ minHeight: 200, fontSize: 16 }}
            defaultValue={typeof valor === "string" ? valor : ""}
            onBlur={(e) => e.target.value.trim() && guardar(paso.id, e.target.value, false)}
            placeholder="Escribe aquí tu instrucción"
          />
        )}

        {error && <div className="dg-alert dg-alert-bad" style={{ marginTop: 12 }}>{error}</div>}

        <div className="dgp-nav">
          {i > 0 && <button type="button" className="dg-btn dg-btn-sec" onClick={() => setI(i - 1)}>Atrás</button>}
          {!ultimo && (
            <button type="button" className="dg-btn" disabled={!respondida && paso.tipo !== "ejercicio"} onClick={() => setI(i + 1)}>
              Siguiente
            </button>
          )}
          {ultimo && (
            <button type="button" className="dg-btn dg-btn-acc" disabled={cargando || (!respondida && paso.tipo !== "ejercicio")} onClick={terminar}>
              {cargando ? "Enviando…" : "Enviar respuestas"}
            </button>
          )}
        </div>
      </Caja>
    </>
  );
}

function Caja({ children }: { children: React.ReactNode }) {
  return (
    <main className="dgp-main">
      <div className="dgp-box">{children}</div>
    </main>
  );
}
