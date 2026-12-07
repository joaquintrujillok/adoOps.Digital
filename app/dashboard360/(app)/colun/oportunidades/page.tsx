// Colún · Banco de oportunidades: las tareas que cada persona quiere mejorar
// (pregunta 26). Es el insumo para la cartera de iniciativas.

import Link from "next/link";
import { Etiqueta, Seccion, SinResultados } from "@/components/colun/piezas";
import { oportunidades } from "@/lib/colun/agregados";
import { CUADRANTES } from "@/lib/colun/modelo";
import { cargar, COLOR_CUADRANTE, conFiltros, type ParamsColun } from "@/lib/colun/pagina";

export default async function OportunidadesColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps, sp, config, uno } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  const todas = oportunidades(ps, config.matriz);
  const c = CUADRANTES.find((x) => x.id === uno("c"))?.id;
  const lista = c ? todas.filter((o) => o.cuadrante === c) : todas;

  return (
    <Seccion
      titulo="Banco de oportunidades"
      n={lista.length}
      bajada={`Tareas reales declaradas en la pregunta 26 (opcional): ${todas.length} de ${ps.length} personas escribieron una. Se filtran por gerencia arriba y por cuadrante acá.`}
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href={conFiltros("/dashboard360/colun/oportunidades", sp)} className="colun-pestana" data-activa={!c}>
          Todas ({todas.length})
        </Link>
        {CUADRANTES.map((q) => {
          const n = todas.filter((o) => o.cuadrante === q.id).length;
          return (
            <Link
              key={q.id}
              href={conFiltros("/dashboard360/colun/oportunidades", sp, { c: q.id })}
              className="colun-pestana"
              data-activa={c === q.id}
            >
              {q.id} ({n})
            </Link>
          );
        })}
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {lista.map(({ p, cuadrante }) => (
          <article key={p.id} className="rounded-xl border border-[var(--d360-border)] p-4">
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{p.tareaReal?.trim()}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-[var(--d360-ink-2)]">
              <span className="font-semibold">{p.gerencia}</span>
              <span>·</span>
              <Link
                href={conFiltros(`/dashboard360/colun/personas/${p.id}`, sp)}
                className="hover:text-[var(--colun-rojo)] hover:underline"
              >
                {p.correo}
              </Link>
              <span>· {p.total} pts</span>
              <Etiqueta color={COLOR_CUADRANTE[cuadrante]}>{cuadrante}</Etiqueta>
            </div>
          </article>
        ))}
      </div>
      {lista.length === 0 && <p className="text-[13px] text-[var(--d360-muted)]">No hay tareas declaradas en este grupo.</p>}
    </Seccion>
  );
}
