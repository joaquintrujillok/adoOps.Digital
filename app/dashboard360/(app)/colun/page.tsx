// Colún · Resumen ejecutivo de la línea base.
//
// Cinco hallazgos que se recalculan con los filtros, la brecha entre reconocer
// (casos) y aplicar (ejercicios) como cifra principal, y las dimensiones en %.
// Colores: rojo solo para alertas, verde para cumplimiento; siempre con texto.

import Link from "next/link";
import { Cifra, Seccion, SinResultados } from "@/components/colun/piezas";
import { hallazgos, pct, resumen } from "@/lib/colun/agregados";
import { cargar, conFiltros, fmt1, fmtPct, type ParamsColun } from "@/lib/colun/pagina";

export default async function ResumenColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps, sp, config, todos } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  const r = resumen(ps);
  const h = hallazgos(ps, config.matriz);
  const dims = [...r.dimensiones].sort((a, b) => b.logro - a.logro);
  const preliminares = ps.filter((p) => p.revision === "preliminar").length;
  const filtrado = ps.length < todos.length;

  const lista = [
    {
      cifra: `${fmt1(h.brecha)} pp`,
      titulo: "Reconocen la buena práctica, pero les cuesta aplicarla",
      texto: `Logran ${fmtPct(h.casosPct)} en los casos situacionales y ${fmtPct(h.ejPct)} en los ejercicios de aplicación.`,
      href: "/dashboard360/colun/bloques",
    },
    {
      cifra: String(h.aplicadoOMas),
      titulo: `${fmtPct(h.aplicadoPct)} tiene nivel aplicado o superior`,
      texto: `${h.aplicadoOMas} de ${h.n} personas suman 60 puntos o más; el resto parte desde inicial o en desarrollo.`,
      href: "/dashboard360/colun/bloques",
    },
    {
      cifra: fmtPct(h.prioridades[0]?.pct ?? 0),
      titulo: `${fmtPct(h.prioridades[0]?.pct ?? 0)} prioriza ${(h.prioridades[0]?.texto ?? "").toLowerCase()}`,
      texto: `Le sigue ${(h.prioridades[1]?.texto ?? "").toLowerCase()} (${fmtPct(h.prioridades[1]?.pct ?? 0)}). Pregunta 10, hasta tres opciones: no suman 100.`,
      href: "/dashboard360/colun/adopcion",
    },
    {
      cifra: String(h.activar),
      titulo: `${h.activar} personas listas para activar un proyecto`,
      texto: `${fmtPct(h.activarPct)} combina nivel aplicado o superior con una tarea identificada (P11). Es una cartera por validar, no proyectos aprobados.`,
      href: "/dashboard360/colun/matriz",
    },
    {
      cifra: String(h.dispuestos),
      titulo: `${h.dispuestos} dispuestos a compartir; ${h.potenciales} referentes potenciales`,
      texto: "Dispuestos: P25 C o D. Referente potencial: además tiene nivel aplicado o superior.",
      href: "/dashboard360/colun/talento",
    },
  ];

  return (
    <div className="space-y-6">
      <Seccion
        titulo="Cinco hallazgos"
        n={h.n}
        bajada={
          <>
            {filtrado ? "Recalculados para el grupo filtrado." : "Sobre las 221 respuestas de la línea base."}
            {preliminares > 0 && ` Los ejercicios de ${preliminares} personas siguen con corrección preliminar (IA).`}
          </>
        }
      >
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {lista.map((x, i) => (
            <li key={x.titulo}>
              <Link
                href={conFiltros(x.href, sp)}
                className="flex h-full flex-col rounded-2xl border border-[var(--d360-border)] bg-[var(--colun-crema)] p-4 transition hover:border-[var(--colun-cafe)]"
              >
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--colun-cafe)]">Hallazgo {i + 1}</span>
                <span className="mt-1 text-[30px] font-bold leading-none tabular-nums text-[var(--d360-ink)]">{x.cifra}</span>
                <span className="mt-2 text-[14px] font-bold leading-snug">{x.titulo}</span>
                <span className="mt-1 text-[12px] leading-snug text-[var(--d360-ink-2)]">{x.texto}</span>
              </Link>
            </li>
          ))}
        </ol>
      </Seccion>

      <Seccion
        titulo={`Brecha de ${fmt1(h.brecha)} puntos entre reconocer y aplicar`}
        n={r.n}
        bajada="Logro promedio en escala 0–100. Casos situacionales (preguntas 12–21): reconocer la buena práctica. Ejercicios 22–24: aplicarla al escribir una instrucción, analizar un proceso o diseñar un asistente."
      >
        <div className="space-y-5">
          {[
            { etiqueta: "Casos · reconocer", valor: h.casosPct, abs: `${fmt1(r.casosVsEjercicios.casos)} / 50`, color: "var(--colun-verde)" },
            { etiqueta: "Ejercicios · aplicar", valor: h.ejPct, abs: `${fmt1(r.casosVsEjercicios.ejercicios)} / 50`, color: "var(--colun-ambar)" },
          ].map((b) => (
            <div key={b.etiqueta}>
              <div className="mb-1 flex items-baseline justify-between gap-3">
                <span className="text-[14px] font-bold">{b.etiqueta}</span>
                <span className="text-[13px] text-[var(--d360-ink-2)]">
                  {b.abs} · <strong className="text-[22px] tabular-nums text-[var(--d360-ink)]">{fmtPct(b.valor)}</strong>
                </span>
              </div>
              <div className="relative h-7 rounded-full bg-[#f1ece6]">
                <div className="h-full rounded-full" style={{ width: `${b.valor}%`, background: b.color }} />
              </div>
            </div>
          ))}
          {/* Escala 0–100 con la brecha marcada entre los dos logros. */}
          <div className="relative h-8">
            <div
              className="absolute top-0 flex h-full items-center justify-center rounded-md border-2 border-dashed border-[var(--colun-rojo)] bg-[var(--colun-rojo-suave)] text-[12px] font-bold text-[var(--colun-rojo-oscuro)]"
              style={{ left: `${h.ejPct}%`, width: `${Math.max(h.brecha, 0)}%` }}
              title="Brecha entre casos y ejercicios"
            >
              brecha {fmt1(h.brecha)} pp
            </div>
          </div>
          <div className="flex justify-between text-[11px] tabular-nums text-[var(--d360-muted)]">
            {[0, 25, 50, 75, 100].map((x) => (
              <span key={x}>{x}</span>
            ))}
          </div>
        </div>
      </Seccion>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Seccion
          titulo={`${dims[0].nombre} es la dimensión más alta (${fmtPct(dims[0].logro)}); ${dims.at(-1)!.nombre.toLowerCase()}, la más baja (${fmtPct(dims.at(-1)!.logro)})`}
          n={r.n}
          bajada="Promedio de cada dimensión como % de su máximo, de mayor a menor."
        >
          <div className="space-y-3">
            {dims.map((d) => (
              <div key={d.id} className="grid grid-cols-[minmax(0,1fr)_56px] items-center gap-3 sm:grid-cols-[220px_minmax(0,1fr)_56px]">
                <span className="text-[13px] font-semibold sm:col-auto">{d.nombre}</span>
                <div className="col-span-2 row-start-2 h-4 rounded-full bg-[#f1ece6] sm:col-span-1 sm:row-start-auto">
                  <div className="h-full rounded-full bg-[var(--colun-celeste)]" style={{ width: `${d.logro}%` }} title={`${fmt1(d.promedio)} / ${d.max}`} />
                </div>
                <span className="text-right text-[16px] font-bold tabular-nums">{fmtPct(d.logro)}</span>
              </div>
            ))}
          </div>
        </Seccion>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Cifra
            etiqueta="Puntaje promedio"
            valor={fmt1(r.promedio)}
            nota={`Mediana ${fmt1(r.mediana).replace(",0", "")} · sobre 100 · n = ${r.n}`}
            acento="var(--colun-cafe)"
          />
          <Cifra
            etiqueta="Uso diario de IA"
            valor={fmtPct(pct(r.usoDiario, r.n))}
            nota={`${r.usoDiario} de ${r.n} usan IA todos los días o casi (P6)`}
            acento="var(--colun-celeste)"
          />
        </div>
      </div>
    </div>
  );
}
