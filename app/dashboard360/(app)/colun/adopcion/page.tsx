// Colún · Adopción declarada: uso, autonomía, acceso, barreras e intereses.
// Estas preguntas no suman puntos; describen el contexto.

import { Barras, Seccion, SinResultados } from "@/components/colun/piezas";
import { autonomiaVsPuntaje, distribucion } from "@/lib/colun/agregados";
import type { CampoOpcion } from "@/lib/colun/modelo";
import { cargar, fmt1, fmtPct, type ParamsColun } from "@/lib/colun/pagina";
import type { Participante } from "@/lib/colun/modelo";

const PREGUNTAS: { campo: CampoOpcion; titulo: string; multiple?: string; color: string }[] = [
  { campo: "frecuencia", titulo: "Frecuencia de uso · últimas 4 semanas (P6)", color: "var(--colun-rojo)" },
  { campo: "autonomia", titulo: "Autonomía declarada (P8)", color: "var(--colun-verde)" },
  { campo: "acceso_gemini", titulo: "Acceso a Gemini con la cuenta de trabajo (P5)", color: "var(--colun-celeste)" },
  { campo: "usos", titulo: "Para qué han usado IA en el trabajo (P7)", multiple: "Marca múltiple", color: "var(--colun-verde-claro)" },
  { campo: "barreras", titulo: "Dificultades para aplicar IA (P9)", multiple: "Hasta tres", color: "var(--colun-rojo)" },
  { campo: "intereses", titulo: "Aplicaciones que quieren priorizar (P10)", multiple: "Hasta tres", color: "var(--colun-verde)" },
  { campo: "info_tarea", titulo: "Disponibilidad de la información de su tarea (P11)", color: "var(--colun-cafe)" },
  { campo: "disposicion", titulo: "Disposición a compartir aprendizajes (P25)", color: "var(--colun-verde-claro)" },
];

function Pregunta({ ps, campo, titulo, multiple, color }: (typeof PREGUNTAS)[number] & { ps: Participante[] }) {
  const d = distribucion(ps, campo);
  return (
    <Seccion
      titulo={titulo}
      n={ps.length}
      bajada={multiple ? `${multiple}: el % es sobre personas y no suma 100.` : undefined}
    >
      <Barras
        datos={d.map((x) => ({ etiqueta: x.texto, valor: x.n, texto: `${x.n} · ${fmtPct(x.pct)}` }))}
        color={color}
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
      <Seccion
        titulo="Autonomía declarada frente a puntaje medido"
        n={ps.length}
        bajada="Promedio del puntaje (0–100) de quienes eligieron cada nivel de autonomía. Contrasta lo que la persona cree que sabe hacer con lo que resolvió."
      >
        <Barras
          datos={cruce.map((x) => ({
            etiqueta: `${x.texto} (${x.n})`,
            valor: x.n ? x.promedio : 0,
            texto: x.n ? fmt1(x.promedio) : "—",
            color: x.n && x.promedio >= 60 ? "var(--colun-verde)" : "var(--colun-rojo)",
          }))}
          anchoEtiqueta={330}
        />
      </Seccion>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {PREGUNTAS.map((p) => (
          <Pregunta key={p.campo} ps={ps} {...p} />
        ))}
      </div>
    </div>
  );
}
