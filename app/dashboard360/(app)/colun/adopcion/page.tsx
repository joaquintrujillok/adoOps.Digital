// Colún · Adopción declarada: uso, autonomía, aplicaciones, acceso y barreras.
// Estas preguntas no suman puntos; describen el contexto. Orden de Nelson (V2):
// primero las cinco que orientan la decisión, después el resto.

import { Barras, Seccion, SinResultados } from "@/components/colun/piezas";
import { autonomiaVsPuntaje, distribucion } from "@/lib/colun/agregados";
import type { CampoOpcion, Participante } from "@/lib/colun/modelo";
import { cargar, fmt1, fmtPct, type ParamsColun } from "@/lib/colun/pagina";

type Def = { campo: CampoOpcion; pregunta: string; multiple?: string; color: string; titulo: (top: Top, ps: Participante[]) => string };
type Top = { texto: string; n: number; pct: number }[];

const t = (x: Top[number]) => `${fmtPct(x.pct)} «${x.texto.toLowerCase()}»`;

const PRINCIPALES: Def[] = [
  {
    campo: "frecuencia",
    pregunta: "P6 · frecuencia de uso, últimas 4 semanas",
    color: "var(--colun-celeste)",
    titulo: (_, ps) => {
      const d = distribucion(ps, "frecuencia");
      const semanal = d.filter((x) => ["C", "D", "E"].includes(x.letra)).reduce((a, x) => a + x.pct, 0);
      return `${fmtPct(semanal)} usa IA al menos una vez por semana`;
    },
  },
  {
    campo: "autonomia",
    pregunta: "P8 · autonomía declarada",
    color: "var(--colun-celeste)",
    titulo: (top) => `La respuesta más frecuente: ${t(top[0])}`,
  },
  {
    campo: "intereses",
    pregunta: "P10 · aplicaciones que quieren priorizar",
    multiple: "Hasta tres",
    color: "var(--colun-celeste)",
    titulo: (top) => `Priorizan ${top[0].texto.toLowerCase()} (${fmtPct(top[0].pct)}) y ${top[1].texto.toLowerCase()} (${fmtPct(top[1].pct)})`,
  },
  {
    campo: "acceso_gemini",
    pregunta: "P5 · acceso a Gemini con la cuenta de trabajo",
    color: "var(--colun-celeste)",
    titulo: (_, ps) => `${fmtPct(distribucion(ps, "acceso_gemini").find((x) => x.letra === "A")!.pct)} accede y puede usar Gemini`,
  },
  {
    campo: "barreras",
    pregunta: "P9 · dificultades para aplicar IA",
    multiple: "Hasta tres",
    color: "var(--colun-ambar)",
    titulo: (top) => `Las barreras principales: ${top.slice(0, 3).map((x) => `${x.texto.toLowerCase()} (${fmtPct(x.pct)})`).join(", ")}`,
  },
];

const SECUNDARIAS: Def[] = [
  { campo: "usos", pregunta: "P7 · tareas en que ya usan IA", multiple: "Marca múltiple", color: "var(--colun-celeste)", titulo: (top) => `El uso más extendido: ${t(top[0])}` },
  { campo: "info_tarea", pregunta: "P11 · información de su tarea", color: "var(--colun-celeste)", titulo: (top) => `La respuesta más frecuente: ${t(top[0])}` },
  { campo: "disposicion", pregunta: "P25 · disposición a compartir", color: "var(--colun-celeste)", titulo: (top) => `La respuesta más frecuente: ${t(top[0])}` },
];

function Pregunta({ ps, def }: { ps: Participante[]; def: Def }) {
  const d = distribucion(ps, def.campo);
  // La opción "excluyente" (Ninguna / No encuentro dificultades) no es un hallazgo: se excluye del título.
  const top = [...d].filter((x) => !/^(ninguna|no encuentro|otra)/i.test(x.texto)).sort((a, b) => b.n - a.n);
  return (
    <Seccion
      titulo={top.length >= 3 && top[0].n > 0 ? def.titulo(top, ps) : def.pregunta}
      n={ps.length}
      bajada={
        <>
          {def.pregunta}.
          {def.multiple && (
            <>
              {" "}
              <strong>{def.multiple}: cada % es sobre personas y no suman 100.</strong>
            </>
          )}
        </>
      }
    >
      <Barras
        datos={d.map((x) => ({ etiqueta: `${x.letra}. ${x.texto}`, valor: x.n, texto: `${x.n} · ${fmtPct(x.pct)}` }))}
        color={def.color}
        anchoEtiqueta={250}
      />
    </Seccion>
  );
}

export default async function AdopcionColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  const cruce = autonomiaVsPuntaje(ps);

  return (
    <div className="space-y-6">
      <p className="max-w-[85ch] text-[13px] leading-relaxed text-[var(--d360-ink-2)]">
        Lo que las personas declaran sobre su uso de IA. No suma puntos ni está verificado. En las preguntas de selección
        múltiple (P7, P9 y P10) una persona marca varias opciones: los porcentajes se calculan sobre personas y no suman 100.
      </p>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {PRINCIPALES.map((d) => (
          <Pregunta key={d.campo} ps={ps} def={d} />
        ))}
        <Seccion
          titulo="Autonomía declarada frente a puntaje medido"
          n={ps.length}
          bajada="Promedio del puntaje (0–100) de quienes eligieron cada nivel de autonomía. Verde: 60 o más."
        >
          <Barras
            datos={cruce.map((x) => ({
              etiqueta: `${x.letra}. ${x.texto} (${x.n})`,
              valor: x.n ? x.promedio : 0,
              texto: x.n ? fmt1(x.promedio) : "—",
              color: x.n && x.promedio >= 60 ? "var(--colun-verde)" : "var(--colun-celeste)",
            }))}
            anchoEtiqueta={250}
          />
        </Seccion>
      </div>
      <h2 className="pt-2 text-[14px] font-bold text-[var(--d360-ink-2)]">Contexto complementario</h2>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {SECUNDARIAS.map((d) => (
          <Pregunta key={d.campo} ps={ps} def={d} />
        ))}
      </div>
    </div>
  );
}
