"use client";

// Colún · formulario de la evaluación de salida. Una pregunta por pantalla,
// barra de avance y guardado en el servidor cada vez que se avanza, para que
// nadie pierda 25 minutos de respuestas por cerrar la pestaña.
//
// Sigue las convenciones del flujo de Pulso (`app/p/[codigo]/Participante.tsx`):
// token aleatorio en localStorage (si falla, se responde igual y solo se pierde
// poder retomar), POST con `accion` a una API pública y opciones como botones
// con su letra. Lo distinto es la identificación al inicio: acá el correo es
// la llave con el diagnóstico inicial, así que va primero.
//
// No importa nada de `lib/colun/salida.ts`: la clave no llega al navegador.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AVISO_SIN_IA,
  DESPEDIDA,
  INTRO,
  PREGUNTAS,
  PROGRAMA,
  SUBTITULO,
  TIPOS_TIEMPO,
  TITULO,
  validar,
  type Pregunta,
  type Respuestas,
} from "@/lib/colun/instrumento-salida";

type Paso = "portada" | "aviso" | string;
const PASOS: Paso[] = ["portada", "p1", "p2", "aviso", ...PREGUNTAS.slice(2).map((p) => p.id)];
const POR_ID = new Map(PREGUNTAS.map((p) => [p.id, p]));
const TOTAL = PREGUNTAS.length;
const LOGO = "/colun/logo-colun.png";

const K_TOKEN = "colun-salida:token";
const K_CORREO = "colun-salida:correo";

function nuevoToken(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

function leerLocal(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function escribirLocal(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* modo privado: se responde igual, solo no se puede retomar */
  }
}

const palabras = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

type Final = null | "gracias" | "completa";

export default function FormSalida() {
  const [i, setI] = useState(0);
  const [correo, setCorreo] = useState("");
  const [resp, setResp] = useState<Respuestas>({});
  const [enOtro, setEnOtro] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [perdida, setPerdida] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [final, setFinal] = useState<Final>(null);
  const token = useRef<string>("");

  useEffect(() => {
    let t = leerLocal(K_TOKEN);
    if (!t || !/^[a-f0-9]{32}$/.test(t)) {
      t = nuevoToken();
      escribirLocal(K_TOKEN, t);
    }
    token.current = t;
    const c = leerLocal(K_CORREO);
    if (c) setCorreo(c);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [i, final]);

  const paso = PASOS[i];
  const pregunta = POR_ID.get(paso);

  const api = useCallback(
    async (body: Record<string, unknown>) => {
      const r = await fetch("/api/colun/salida", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, correo, token: token.current }),
      });
      const datos = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, datos };
    },
    [correo],
  );

  const irA = (id: string) => {
    const k = PASOS.indexOf(id);
    if (k >= 0) setI(k);
  };

  async function iniciar() {
    const v = validar(POR_ID.get("p1")!, correo);
    if (!v.ok) return setError(v.error);
    const c = v.valor as string;
    setCorreo(c);
    escribirLocal(K_CORREO, c);
    setOcupado(true);
    setError(null);
    try {
      const r = await fetch("/api/colun/salida", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "iniciar", correo: c, token: token.current }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setError(d.error ?? "No pudimos continuar. Intenta de nuevo.");
      setPerdida(false);
      if (d.estado === "completa") return setFinal("completa");
      let ya: Respuestas = {};
      let otros = new Set<string>();
      if (d.estado === "retoma") ya = d.respuestas ?? {};
      if (d.estado === "otro_dispositivo") otros = new Set<string>(d.respondidas ?? []);
      setResp(ya);
      setEnOtro(otros);
      const respondida = (id: string) => otros.has(id) || validar(POR_ID.get(id)!, ya[id]).ok;
      const siguiente = PREGUNTAS.slice(1).find((p) => p.obligatoria && !respondida(p.id));
      if (!siguiente) irA("p28");
      else if (siguiente.n >= 3 && d.estado !== "nueva") irA(siguiente.id);
      else irA("p2");
    } catch {
      setError("No pudimos conectarnos. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setOcupado(false);
    }
  }

  async function avanzar(p: Pregunta, valor: unknown) {
    setError(null);
    const v = validar(p, valor);
    const saltable = !v.ok && enOtro.has(p.id) && valor === undefined;
    if (!v.ok && !saltable) return setError(v.error);

    setOcupado(true);
    try {
      if (v.ok && !(p.tipo === "parrafo" && v.valor === "")) {
        const r = await api({ accion: "guardar", respuestas: { [p.id]: v.valor } });
        if (!r.ok) {
          if (r.status === 409) setPerdida(true);
          return setError(r.datos.error ?? "No pudimos guardar. Intenta de nuevo.");
        }
        setResp((x) => ({ ...x, [p.id]: v.valor }));
      }
      if (p.id === "p28") {
        const r = await api({ accion: "terminar" });
        if (r.ok) return setFinal("gracias");
        if (r.status === 409) setPerdida(true);
        const faltan = String(r.datos.error ?? "").match(/\d+/g);
        setError(r.datos.error ?? "No pudimos enviar. Intenta de nuevo.");
        if (faltan?.length) irA(`p${faltan[0]}`);
        return;
      }
      setI((k) => Math.min(k + 1, PASOS.length - 1));
    } catch {
      setError("No pudimos conectarnos. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setOcupado(false);
    }
  }

  const fijar = (id: string, v: unknown) => {
    setError(null);
    setResp((x) => ({ ...x, [id]: v as Respuestas[string] }));
  };

  // ── Pantallas finales ──
  if (final) {
    return (
      <Marco>
        <section className="cs-portada">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO} alt="Colun" className="cs-portada-logo" />
          <h1>{final === "gracias" ? "Evaluación enviada" : "Ya respondiste esta evaluación"}</h1>
          <p>
            {final === "gracias"
              ? DESPEDIDA
              : "Tu evaluación de salida ya fue enviada con este correo. No es necesario responderla de nuevo."}
          </p>
        </section>
      </Marco>
    );
  }

  // ── Portada ──
  if (paso === "portada") {
    return (
      <Marco>
        <section className="cs-portada">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO} alt="Colun" className="cs-portada-logo" />
          <div className="cs-kicker" style={{ marginTop: 22 }}>
            {TITULO}
          </div>
          <h1 style={{ marginTop: 8 }}>{SUBTITULO}</h1>
          <p style={{ fontWeight: 600, color: "var(--cs-tinta)" }}>{PROGRAMA}</p>
          {INTRO.map((t, k) => (
            <p key={k}>{t}</p>
          ))}
        </section>
        <Pie>
          <span />
          <button className="cs-boton" onClick={() => setI(1)}>
            Comenzar →
          </button>
        </Pie>
      </Marco>
    );
  }

  // ── Aviso antes de la 3 ──
  if (paso === "aviso") {
    return (
      <Marco avance={2}>
        <div className="cs-aviso-grande">
          <h2>Antes de continuar</h2>
          <p>{AVISO_SIN_IA}</p>
        </div>
        <Pie>
          <button className="cs-boton-sec" onClick={() => setI((k) => k - 1)}>
            ← Atrás
          </button>
          <button className="cs-boton" onClick={() => setI((k) => k + 1)}>
            Entendido →
          </button>
        </Pie>
      </Marco>
    );
  }

  const p = pregunta!;
  const valor = p.id === "p1" ? correo : resp[p.id];
  const primeraDeSeccion = PREGUNTAS.find((q) => q.seccion === p.seccion)?.id === p.id;
  const ultimo = p.id === "p28";

  return (
    <Marco avance={p.n - 1}>
      <div className="cs-seccion">{p.seccion}</div>
      {p.introSeccion && primeraDeSeccion && <div className="cs-intro-seccion">{p.introSeccion}</div>}
      <div className="cs-num">
        {String(p.n).padStart(2, "0")} / {TOTAL}
        {!p.obligatoria && " · opcional"}
      </div>
      <h1 className={`cs-enunciado${p.enunciado.length > 180 ? " cs-largo" : ""}`}>{p.enunciado}</h1>
      {p.ayuda && <div className="cs-ayuda">{p.ayuda}</div>}
      {p.detalle && (
        <div className="cs-detalle">
          {p.detalle.map((d, k) => (
            <p key={k}>{d}</p>
          ))}
        </div>
      )}
      {enOtro.has(p.id) && valor === undefined && (
        <div className="cs-aviso">
          Ya respondiste esta pregunta en otro dispositivo. Puedes seguir sin cambiarla o responderla de nuevo.
        </div>
      )}

      {p.tipo === "correo" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            iniciar();
          }}
        >
          <input
            className="cs-campo"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="nombre@colun.cl"
            value={correo}
            onChange={(e) => {
              setError(null);
              setCorreo(e.target.value);
            }}
            autoFocus
          />
        </form>
      )}

      {p.tipo === "unica" && (
        <div className="cs-opciones" role="radiogroup" aria-label={p.enunciado}>
          {p.opciones!.map((o) => (
            <button
              key={o.valor}
              type="button"
              role="radio"
              aria-checked={valor === o.valor}
              className="cs-opcion"
              disabled={ocupado}
              onClick={() => {
                fijar(p.id, o.valor);
                // Como en un Typeform: elegir es avanzar. Se pasa el valor
                // explícito porque el estado todavía no se actualizó.
                if (!ultimo) setTimeout(() => avanzar(p, o.valor), 220);
              }}
            >
              {o.marca && <span className="cs-marca">{o.marca}</span>}
              <span className="cs-opcion-txt">{o.texto}</span>
            </button>
          ))}
        </div>
      )}

      {p.tipo === "casillas" && (
        <Casillas p={p} valor={(valor as string[] | undefined) ?? []} onCambio={(v) => fijar(p.id, v)} />
      )}

      {p.tipo === "cuadricula" && (
        <div>
          {p.filas!.map((f) => {
            const actual = ((valor as Record<string, string> | undefined) ?? {})[f.id];
            return (
              <div key={f.id} className="cs-fila" role="radiogroup" aria-label={f.texto}>
                <div className="cs-fila-titulo">{f.texto}</div>
                <div className="cs-chips">
                  {p.opciones!.map((o) => (
                    <button
                      key={o.valor}
                      type="button"
                      role="radio"
                      aria-checked={actual === o.valor}
                      className="cs-chip"
                      onClick={() => fijar(p.id, { ...((valor as Record<string, string>) ?? {}), [f.id]: o.valor })}
                    >
                      {o.texto}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {p.tipo === "parrafo" && (
        <>
          <textarea
            className="cs-texto"
            value={(valor as string | undefined) ?? ""}
            onChange={(e) => fijar(p.id, e.target.value)}
            placeholder="Escribe tu respuesta…"
          />
          <div className="cs-contador">{palabras((valor as string | undefined) ?? "")} palabras</div>
        </>
      )}

      {p.tipo === "tiempos" && <Tiempos valor={valor as Record<string, unknown> | undefined} onCambio={(v) => fijar(p.id, v)} />}

      {error && (
        <div className="cs-error" role="alert">
          {error}
          {perdida && (
            <div style={{ marginTop: 8 }}>
              <button
                className="cs-boton-sec"
                onClick={() => {
                  setError(null);
                  irA("p1");
                }}
              >
                Volver a ingresar mi correo
              </button>
            </div>
          )}
        </div>
      )}

      <Pie>
        <button className="cs-boton-sec" onClick={() => setI((k) => Math.max(0, k - 1))} disabled={ocupado}>
          ← Atrás
        </button>
        <button
          className="cs-boton"
          disabled={ocupado}
          onClick={() => (p.tipo === "correo" ? iniciar() : avanzar(p, valor))}
        >
          {ocupado ? "Guardando…" : ultimo ? "Enviar evaluación" : p.tipo === "correo" ? "Continuar →" : "Siguiente →"}
        </button>
      </Pie>
    </Marco>
  );
}

// ── Piezas ──────────────────────────────────────────────────────────────────

function Marco({ children, avance }: { children: React.ReactNode; avance?: number }) {
  return (
    <>
      {avance !== undefined && (
        <header className="cs-barra">
          <div className="cs-barra-in">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={LOGO} alt="Colun" className="cs-logo" />
            <div className="cs-avance">
              <div className="cs-avance-txt">
                <span>Evaluación de salida</span>
                <span>{Math.round((avance / TOTAL) * 100)}%</span>
              </div>
              <div className="cs-avance-pista" aria-hidden="true">
                <i style={{ width: `${(avance / TOTAL) * 100}%` }} />
              </div>
            </div>
          </div>
        </header>
      )}
      <main className="cs-main">{children}</main>
    </>
  );
}

function Pie({ children }: { children: React.ReactNode }) {
  return (
    <footer className="cs-pie">
      <div className="cs-pie-in">{children}</div>
    </footer>
  );
}

function Casillas({ p, valor, onCambio }: { p: Pregunta; valor: string[]; onCambio: (v: string[]) => void }) {
  const lleno = p.maximo !== undefined && valor.length >= p.maximo;
  const alternar = (v: string) => {
    if (valor.includes(v)) return onCambio(valor.filter((x) => x !== v));
    if (v === p.excluyente) return onCambio([v]);
    const sin = valor.filter((x) => x !== p.excluyente);
    if (p.maximo !== undefined && sin.length >= p.maximo) return;
    onCambio([...sin, v]);
  };
  return (
    <div className="cs-opciones" role="group" aria-label={p.enunciado}>
      {p.opciones!.map((o) => {
        const marcada = valor.includes(o.valor);
        const bloqueada = !marcada && lleno && o.valor !== p.excluyente && !valor.includes(p.excluyente ?? "");
        return (
          <button
            key={o.valor}
            type="button"
            role="checkbox"
            aria-checked={marcada}
            className="cs-opcion cs-casilla"
            disabled={bloqueada}
            onClick={() => alternar(o.valor)}
          >
            <span className="cs-marca">{marcada ? "✓" : o.marca}</span>
            <span className="cs-opcion-txt">{o.texto}</span>
          </button>
        );
      })}
      {p.maximo && (
        <div className="cs-ayuda">
          {valor.length} de {p.maximo} como máximo
        </div>
      )}
    </div>
  );
}

function Tiempos({
  valor,
  onCambio,
}: {
  valor: Record<string, unknown> | undefined;
  onCambio: (v: Record<string, unknown>) => void;
}) {
  const v = valor ?? {};
  const fijar = (k: string, x: unknown) => onCambio({ ...v, [k]: x });
  const num = (k: string) => (v[k] === null || v[k] === undefined ? "" : String(v[k]).replace(".", ","));
  const campo = (k: string, etiqueta: string, sufijo: string) => (
    <label>
      {etiqueta}
      <input
        className="cs-campo"
        inputMode="decimal"
        placeholder={sufijo}
        value={num(k)}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,]/g, "");
          fijar(k, t);
        }}
      />
    </label>
  );
  return (
    <>
      <div className="cs-tiempos">
        {campo("antes", "Antes", "minutos por ejecución")}
        {campo("despues", "Después", "minutos por ejecución")}
        {campo("frecuencia", "Frecuencia aproximada", "ejecuciones al mes")}
      </div>
      <div className="cs-sub">
        <span className="cs-etiqueta">Los tiempos fueron…</span>
        <div className="cs-chips" role="radiogroup">
          {TIPOS_TIEMPO.map((t) => (
            <button
              key={t.valor}
              type="button"
              role="radio"
              aria-checked={v.tipo === t.valor}
              className="cs-chip"
              onClick={() => fijar("tipo", t.valor)}
            >
              {t.texto}
            </button>
          ))}
        </div>
      </div>
      <div className="cs-sub">
        <span className="cs-etiqueta">Comentario (opcional)</span>
        <textarea
          className="cs-texto"
          style={{ minHeight: 110, marginTop: 8 }}
          value={typeof v.comentario === "string" ? v.comentario : ""}
          onChange={(e) => fijar("comentario", e.target.value)}
        />
      </div>
    </>
  );
}

