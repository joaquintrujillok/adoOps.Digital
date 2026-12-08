// Colún · Talento interno: quién puede acompañar a otros.
//
// Dispuesto a compartir (P25 C o D) no es lo mismo que referente potencial:
// el referente potencial además tiene nivel aplicado o superior (≥ 60). Es una
// lista para conversar con cada gerencia, no una designación.

import Link from "next/link";
import { Cifra, Etiqueta, Seccion, SinResultados } from "@/components/colun/piezas";
import { pct, porGerencia } from "@/lib/colun/agregados";
import { esReferentePotencial, SIN_CLASIFICAR, textoOpcion, type Participante } from "@/lib/colun/modelo";
import { cargar, COLOR_NIVEL, conFiltros, fmtPct, type ParamsColun } from "@/lib/colun/pagina";

export default async function TalentoColun({ searchParams }: { searchParams: Promise<ParamsColun> }) {
  const { ps, sp } = await cargar(searchParams);
  if (ps.length === 0) return <SinResultados />;
  const dispuestos = ps.filter((p) => p.referenteInterno);
  const potenciales = dispuestos.filter(esReferentePotencial);
  const enDesarrollo = dispuestos.filter((p) => !esReferentePotencial(p));
  const porG = porGerencia(ps).map((g) => {
    const de = ps.filter((p) => p.gerencia === g.gerencia);
    return { gerencia: g.gerencia, n: g.n, dispuestos: de.filter((p) => p.referenteInterno).length, potenciales: de.filter(esReferentePotencial).length };
  });

  const tabla = (lista: Participante[]) => (
    <div className="overflow-x-auto">
      <table className="colun-tabla">
        <thead>
          <tr>
            <th>Correo</th>
            <th>Gerencia</th>
            <th>Cargo</th>
            <th className="colun-num">Total</th>
            <th>Nivel</th>
            <th>Disposición (P25)</th>
          </tr>
        </thead>
        <tbody>
          {[...lista]
            .sort((a, b) => b.total - a.total)
            .map((p) => (
              <tr key={p.id}>
                <td>
                  <Link href={conFiltros(`/dashboard360/colun/personas/${p.id}`, sp)} className="font-semibold hover:text-[var(--colun-rojo)] hover:underline">
                    {p.correo}
                  </Link>
                </td>
                <td className="whitespace-nowrap">{p.gerencia}</td>
                <td className="max-w-[200px] truncate" title={p.cargo ?? ""}>
                  {p.cargo ?? "—"}
                </td>
                <td className="colun-num font-semibold">{p.total}</td>
                <td>
                  <Etiqueta color={COLOR_NIVEL[p.nivel]}>{p.nivel}</Etiqueta>
                </td>
                <td className="text-[12px]">
                  {p.disposicion}. {textoOpcion("disposicion", p.disposicion)}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      {lista.length === 0 && <p className="py-4 text-center text-[13px] text-[var(--d360-muted)]">Nadie en este grupo.</p>}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Cifra
          etiqueta="Dispuestos a compartir"
          valor={String(dispuestos.length)}
          nota={`${fmtPct(pct(dispuestos.length, ps.length))} de ${ps.length} · P25 C o D`}
          acento="var(--colun-celeste)"
        />
        <Cifra
          etiqueta="Referentes potenciales"
          valor={String(potenciales.length)}
          nota="Dispuestos y con nivel aplicado o superior (≥ 60)"
          acento="var(--colun-verde)"
        />
        <Cifra
          etiqueta="Dispuestos en desarrollo"
          valor={String(enDesarrollo.length)}
          nota="Quieren compartir, pero aún bajo 60: acompañarlos primero"
          acento="var(--colun-ambar)"
        />
      </div>

      <Seccion
        titulo={`${potenciales.length} referentes potenciales en ${new Set(potenciales.map((p) => p.gerencia)).size} gerencias`}
        n={ps.length}
        bajada="Por gerencia. Una gerencia sin referentes potenciales necesita apoyo desde otra área."
      >
        <div className="overflow-x-auto">
          <table className="colun-tabla">
            <thead>
              <tr>
                <th>Gerencia</th>
                <th className="colun-num">n</th>
                <th className="colun-num">Dispuestos a compartir</th>
                <th className="colun-num">Referentes potenciales</th>
              </tr>
            </thead>
            <tbody>
              {porG.map((g) => (
                <tr key={g.gerencia} className={g.gerencia === SIN_CLASIFICAR ? "text-[var(--d360-muted)]" : ""}>
                  <td className="font-semibold">{g.gerencia}</td>
                  <td className="colun-num">{g.n}</td>
                  <td className="colun-num">{g.dispuestos}</td>
                  <td className="colun-num font-bold">
                    {g.potenciales || <span className="font-normal text-[var(--d360-muted)]">ninguno</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Seccion>

      <Seccion titulo="Referentes potenciales" n={potenciales.length} bajada="Dispuestos a compartir con nivel aplicado o superior. Es una propuesta para validar con cada gerencia.">
        {tabla(potenciales)}
      </Seccion>
      <Seccion titulo="Dispuestos a compartir, aún en desarrollo" n={enDesarrollo.length} bajada="Tienen disposición, pero su puntaje está bajo 60.">
        {tabla(enDesarrollo)}
      </Seccion>
    </div>
  );
}
