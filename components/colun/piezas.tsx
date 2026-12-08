// Piezas de presentación del tablero Colún. Servidor; sin estado.

import type { ReactNode } from "react";

export function Seccion({
  id,
  titulo,
  n,
  bajada,
  acciones,
  children,
  className = "",
}: {
  id?: string;
  titulo: string;
  /** El n del gráfico. Cada gráfico lo muestra: con filtros cambia. */
  n?: number;
  bajada?: ReactNode;
  acciones?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`scroll-mt-4 rounded-2xl border border-[var(--d360-border)] bg-white p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="colun-titulo-seccion">{titulo}</h2>
          {bajada && <p className="mt-1 max-w-[75ch] text-[13px] text-[var(--d360-ink-2)]">{bajada}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {acciones}
          {typeof n === "number" && <N n={n} />}
        </div>
      </div>
      {children}
    </section>
  );
}

export function N({ n }: { n: number }) {
  return (
    <span className="rounded-full bg-[var(--colun-crema)] px-2.5 py-1 text-[11px] font-bold text-[var(--d360-ink-2)]">
      n = {n.toLocaleString("es-CL")}
    </span>
  );
}

export function Cifra({
  etiqueta,
  valor,
  nota,
  acento = "var(--colun-rojo)",
}: {
  etiqueta: string;
  valor: string;
  nota?: ReactNode;
  acento?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--d360-border)] bg-white p-5">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: acento }} />
      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--d360-muted)]">{etiqueta}</div>
      <div className="mt-2 text-[32px] font-bold leading-none tabular-nums text-[var(--d360-ink)]">{valor}</div>
      {nota && <div className="mt-2 text-[12px] text-[var(--d360-ink-2)]">{nota}</div>}
    </div>
  );
}

/** Barra de logro contra un máximo, con la cifra absoluta y el %. */
export function Logro({
  etiqueta,
  valor,
  max,
  color = "var(--colun-celeste)",
  detalle,
}: {
  etiqueta: string;
  valor: number;
  max: number;
  color?: string;
  detalle?: string;
}) {
  const p = max ? Math.min((valor / max) * 100, 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
        <span className="font-semibold text-[var(--d360-ink)]">{etiqueta}</span>
        <span className="tabular-nums text-[var(--d360-ink-2)]">
          {detalle ?? `${valor.toLocaleString("es-CL", { maximumFractionDigits: 1 })} / ${max}`} ·{" "}
          <strong className="text-[var(--d360-ink)]">{Math.round(p)}%</strong>
        </span>
      </div>
      <div className="h-3 rounded-full bg-[#f1ece6]" title={`${etiqueta}: ${Math.round(p)}% del máximo`}>
        <div className="h-full rounded-full" style={{ width: `${p}%`, background: color }} />
      </div>
    </div>
  );
}

/** Barra apilada de niveles (o cualquier composición), con leyenda. */
export function Composicion({
  partes,
  alto = 14,
  leyenda = true,
}: {
  partes: { etiqueta: string; n: number; color: string }[];
  alto?: number;
  leyenda?: boolean;
}) {
  const total = partes.reduce((a, b) => a + b.n, 0) || 1;
  return (
    <div>
      <div className="flex w-full gap-[2px] overflow-hidden rounded-full" style={{ height: alto }}>
        {partes
          .filter((x) => x.n > 0)
          .map((x) => (
            <div
              key={x.etiqueta}
              style={{ width: `${(x.n / total) * 100}%`, background: x.color }}
              title={`${x.etiqueta}: ${x.n} (${Math.round((x.n / total) * 100)}%)`}
            />
          ))}
      </div>
      {leyenda && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--d360-ink-2)]">
          {partes.map((x) => (
            <li key={x.etiqueta} className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: x.color }} />
              {x.etiqueta} · {x.n} ({Math.round((x.n / total) * 100)}%)
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Barras horizontales simples: etiqueta, barra y cifra. */
export function Barras({
  datos,
  color = "var(--colun-celeste)",
  anchoEtiqueta = 260,
}: {
  datos: { etiqueta: string; valor: number; texto: string; color?: string; nota?: string }[];
  color?: string;
  anchoEtiqueta?: number;
}) {
  const tope = Math.max(...datos.map((d) => d.valor), 1);
  return (
    <div className="space-y-2">
      {datos.map((d) => (
        <div
          key={d.etiqueta}
          className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3"
          style={{ ["--ancho-etiqueta" as string]: `${anchoEtiqueta}px` }}
        >
          <div
            className="text-[13px] leading-tight text-[var(--d360-ink-2)] sm:w-[var(--ancho-etiqueta)] sm:shrink-0"
            title={d.nota ?? d.etiqueta}
          >
            {d.etiqueta}
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="h-5 min-w-0 flex-1 rounded-full bg-[#f1ece6]">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.max((d.valor / tope) * 100, d.valor > 0 ? 1.5 : 0)}%`, background: d.color ?? color }}
                title={`${d.etiqueta}: ${d.texto}`}
              />
            </div>
            <div className="w-[84px] shrink-0 text-right text-[13px] font-semibold tabular-nums text-[var(--d360-ink)]">
              {d.texto}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Etiqueta({ children, color }: { children: ReactNode; color: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold"
      style={{ background: `color-mix(in srgb, ${color} 18%, white)`, color: `color-mix(in srgb, ${color} 75%, black)` }}
    >
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}

export function SinResultados() {
  return (
    <div className="rounded-2xl bg-white p-8 text-center text-[14px] text-[var(--d360-ink-2)]">
      Ninguna persona cumple los filtros elegidos.
    </div>
  );
}
