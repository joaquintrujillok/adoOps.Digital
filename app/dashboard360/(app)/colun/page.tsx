// Colún · Resumen de la línea base.

import { Cifra, Composicion, Logro, Seccion, SinResultados } from "@/components/colun/piezas";
import { pct, resumen } from "@/lib/colun/agregados";
import { NIVELES } from "@/lib/colun/modelo";
import { cargar, COLOR_NIVEL, fmt1, fmtPct, type ParamsColun } from "@/lib/colun/pagina";

export default async function ResumenColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  const r = resumen(ps);
  const casos = r.componentes[0];
  const ejercicios = r.componentes.slice(1);
  const logroEj = pct(r.casosVsEjercicios.ejercicios, 50);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Cifra etiqueta="Participantes" valor={r.n.toLocaleString("es-CL")} nota={`${r.referentes} referentes internos potenciales`} />
        <Cifra
          etiqueta="Puntaje promedio"
          valor={fmt1(r.promedio)}
          nota={`Mediana ${fmt1(r.mediana).replace(",0", "")} · sobre 100`}
          acento="var(--colun-verde)"
        />
        <Cifra
          etiqueta="Aplicado o superior"
          valor={fmtPct(pct(r.aplicadoOMas, r.n))}
          nota={`${r.aplicadoOMas} personas con 60 puntos o más`}
          acento="var(--colun-verde-claro)"
        />
        <Cifra
          etiqueta="Uso diario de IA"
          valor={fmtPct(pct(r.usoDiario, r.n))}
          nota={`${r.usoDiario} usan IA todos los días o casi`}
          acento="var(--colun-celeste)"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Seccion titulo="Distribución por nivel" n={r.n}>
          <div className="grid grid-cols-4 items-end gap-3" style={{ height: 190 }}>
            {NIVELES.map((nv) => {
              const v = r.niveles[nv.nombre];
              const alto = Math.max((v / Math.max(...Object.values(r.niveles), 1)) * 150, v ? 4 : 0);
              return (
                <div key={nv.nombre} className="flex h-full flex-col items-center justify-end gap-1.5" title={nv.lectura}>
                  <span className="text-[18px] font-bold tabular-nums">{v}</span>
                  <div className="w-full rounded-t-xl" style={{ height: alto, background: COLOR_NIVEL[nv.nombre] }} />
                </div>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-4 gap-3 text-center">
            {NIVELES.map((nv) => (
              <div key={nv.nombre}>
                <div className="text-[13px] font-semibold">{nv.nombre}</div>
                <div className="text-[11px] text-[var(--d360-muted)]">
                  {nv.min}–{nv.max} · {fmtPct(pct(r.niveles[nv.nombre], r.n))}
                </div>
              </div>
            ))}
          </div>
        </Seccion>

        <Seccion
          titulo="Logro por dimensión"
          n={r.n}
          bajada="Promedio de cada dimensión como % de su máximo, para poder compararlas."
        >
          <div className="space-y-4">
            {r.dimensiones.map((d, i) => (
              <Logro
                key={d.id}
                etiqueta={d.nombre}
                valor={d.promedio}
                max={d.max}
                detalle={`${fmt1(d.promedio)} / ${d.max}`}
                color={["var(--colun-rojo)", "var(--colun-verde)", "var(--colun-verde-claro)", "var(--colun-celeste)"][i]}
              />
            ))}
          </div>
        </Seccion>
      </div>

      <Seccion
        titulo="Dónde está la brecha: casos frente a ejercicios"
        n={r.n}
        bajada="Los casos situacionales miden si se reconoce la buena práctica; los ejercicios, si se sabe aplicarla al escribir una instrucción, analizar un proceso o diseñar un asistente."
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[var(--colun-verde-suave)] p-5">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--colun-verde)]">Casos · reconocer</div>
              <div className="mt-2 text-[34px] font-bold leading-none tabular-nums text-[var(--colun-verde)]">
                {fmt1(casos.promedio)}
                <span className="text-[16px] font-semibold"> / 50</span>
              </div>
              <div className="mt-2 text-[13px] font-semibold">{fmtPct(casos.logro)} del máximo</div>
            </div>
            <div className="rounded-2xl bg-[var(--colun-rojo-suave)] p-5">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--colun-rojo-oscuro)]">Ejercicios · aplicar</div>
              <div className="mt-2 text-[34px] font-bold leading-none tabular-nums text-[var(--colun-rojo-oscuro)]">
                {fmt1(r.casosVsEjercicios.ejercicios)}
                <span className="text-[16px] font-semibold"> / 50</span>
              </div>
              <div className="mt-2 text-[13px] font-semibold">{fmtPct(logroEj)} del máximo</div>
            </div>
            <p className="col-span-2 text-[13px] leading-relaxed text-[var(--d360-ink-2)]">
              Los casos están cerca del techo y la brecha está en los ejercicios: el equipo reconoce la buena práctica,
              pero le cuesta llevarla a una instrucción, un proceso o un asistente concreto.
            </p>
          </div>
          <div className="space-y-4">
            <Logro etiqueta={casos.nombre} valor={casos.promedio} max={casos.max} detalle={`${fmt1(casos.promedio)} / ${casos.max}`} color="var(--colun-verde)" />
            {ejercicios.map((c) => (
              <Logro key={c.id} etiqueta={c.nombre} valor={c.promedio} max={c.max} detalle={`${fmt1(c.promedio)} / ${c.max}`} color="var(--colun-rojo)" />
            ))}
            <Composicion
              partes={[
                { etiqueta: "Casos", n: Math.round(casos.promedio * 10) / 10, color: "var(--colun-verde)" },
                { etiqueta: "Ejercicios", n: Math.round(r.casosVsEjercicios.ejercicios * 10) / 10, color: "var(--colun-rojo)" },
                { etiqueta: "Puntos no logrados", n: Math.round((100 - r.promedio) * 10) / 10, color: "#e7e1da" },
              ]}
              leyenda={false}
            />
            <p className="text-[12px] text-[var(--d360-muted)]">
              Composición del puntaje promedio ({fmt1(r.promedio)} de 100): casos, ejercicios y lo que falta.
            </p>
          </div>
        </div>
      </Seccion>
    </div>
  );
}

