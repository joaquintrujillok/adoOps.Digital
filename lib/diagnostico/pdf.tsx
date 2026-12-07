// Los dos entregables del diagnóstico como PDF (@react-pdf/renderer, igual que
// Tuniche: sin navegador headless en Vercel).
//
// El informe del cliente se arma SOLO con agregados: la función que lo dibuja
// no recibe la lista de participantes, así que no puede imprimir un nombre o
// un correo aunque alguien lo intente. El insumo interno sí la recibe.

import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { ContenidoInforme, MarcaTenant } from "@/db/diag";
import type { Analisis } from "./datos";

function estilos(m: MarcaTenant) {
  return StyleSheet.create({
    pag: { padding: 40, fontSize: 10, color: m.colorTexto, fontFamily: "Helvetica", lineHeight: 1.45 },
    banda: { backgroundColor: m.colorPrimario, color: "#fff", padding: 14, marginBottom: 18, borderRadius: 4 },
    marca: { fontSize: 14, fontFamily: "Helvetica-Bold" },
    titulo: { fontSize: 18, fontFamily: "Helvetica-Bold", marginTop: 4 },
    sub: { fontSize: 10, opacity: 0.85, marginTop: 2 },
    h2: { fontSize: 12, fontFamily: "Helvetica-Bold", color: m.colorPrimario, marginTop: 14, marginBottom: 6 },
    p: { marginBottom: 6 },
    kpis: { flexDirection: "row", gap: 8, marginBottom: 6 },
    kpi: { flex: 1, borderWidth: 1, borderColor: "#dde2e8", borderRadius: 4, padding: 8 },
    kpiN: { fontSize: 16, fontFamily: "Helvetica-Bold", color: m.colorPrimario },
    kpiT: { fontSize: 8, color: "#667085" },
    fila: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#dde2e8", paddingVertical: 4 },
    th: { fontFamily: "Helvetica-Bold", fontSize: 8, color: "#667085" },
    barT: { height: 7, backgroundColor: "#eef0f3", borderRadius: 3, flex: 1, marginHorizontal: 6, marginTop: 3 },
    pie: { position: "absolute", bottom: 20, left: 40, right: 40, fontSize: 7, color: "#98a2b3", flexDirection: "row", justifyContent: "space-between" },
    aviso: { backgroundColor: "#fdf6e8", padding: 6, borderRadius: 3, marginBottom: 6, color: "#6b4a0f" },
  });
}

type S = ReturnType<typeof estilos>;

function Barra({ s, m, etiqueta, pct, rojo }: { s: S; m: MarcaTenant; etiqueta: string; pct: number; rojo?: boolean }) {
  return (
    <View style={{ flexDirection: "row", marginBottom: 4 }}>
      <Text style={{ width: 150 }}>{etiqueta}</Text>
      <View style={s.barT}>
        <View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: 7, backgroundColor: rojo ? "#c0392b" : m.colorPrimario, borderRadius: 3 }} />
      </View>
      <Text style={{ width: 40, textAlign: "right" }}>{pct} %</Text>
    </View>
  );
}

function Pie({ s, m, a, tipo }: { s: S; m: MarcaTenant; a: Analisis; tipo: string }) {
  return (
    <View style={s.pie} fixed>
      <Text>{m.nombre} · Diagnóstico formativo · {tipo}{a.oportunidad.ficticio ? " · DATOS FICTICIOS" : ""}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

function Secciones({ s, c }: { s: S; c: ContenidoInforme }) {
  return (
    <>
      {c.secciones.map((sec) => (
        <View key={sec.id} wrap>
          <Text style={s.h2}>{sec.titulo}</Text>
          {sec.texto.split(/\n+/).map((p, i) => <Text key={i} style={s.p}>{p}</Text>)}
        </View>
      ))}
    </>
  );
}

/** Agregado, sin nombres. Recibe el análisis sin `participantes` a propósito. */
function InformeCliente({ m, a, c }: { m: MarcaTenant; a: Omit<Analisis, "participantes">; c: ContenidoInforme }) {
  const s = estilos(m);
  const ag = a.agregado;
  return (
    <Document title={`Diagnóstico formativo · ${a.oportunidad.cliente}`} author={m.nombre}>
      <Page size="A4" style={s.pag}>
        <View style={s.banda}>
          <Text style={s.marca}>{m.nombre}</Text>
          <Text style={s.titulo}>Diagnóstico formativo · {a.oportunidad.cliente}</Text>
          <Text style={s.sub}>IA generativa · {new Date().toLocaleDateString("es-CL", { timeZone: "America/Santiago" })}</Text>
        </View>
        {ag.avisoCobertura && <Text style={s.aviso}>{ag.avisoCobertura}</Text>}
        <View style={s.kpis}>
          <View style={s.kpi}><Text style={s.kpiN}>{ag.completos}/{ag.invitados}</Text><Text style={s.kpiT}>Respuestas válidas / invitados ({Math.round(ag.cobertura * 100)} %)</Text></View>
          <View style={s.kpi}><Text style={s.kpiN}>{ag.totalPromedio ?? "-"}</Text><Text style={s.kpiT}>Puntaje promedio (0–100)</Text></View>
          <View style={s.kpi}><Text style={s.kpiN}>{ag.seguridad.pct} %</Text><Text style={s.kpiT}>Con alerta de seguridad</Text></View>
        </View>
        <Text style={s.h2}>Distribución por nivel</Text>
        {ag.niveles.map((n) => <Barra key={n.nombre} s={s} m={m} etiqueta={`${n.nombre} (${n.n})`} pct={n.pct} />)}
        <Text style={s.h2}>Logro por dimensión</Text>
        {ag.dimensiones.map((d) => <Barra key={d.id} s={s} m={m} etiqueta={d.nombre} pct={d.pct} rojo={d.alerta} />)}
        <Secciones s={s} c={c} />
        <Text style={s.h2}>Programa recomendado</Text>
        {a.propuesta.modulos.map((mo) => (
          <View key={mo.codigo} style={s.fila}><Text style={{ flex: 1 }}>{mo.nombre}</Text><Text style={{ width: 50, textAlign: "right" }}>{mo.horas} h</Text></View>
        ))}
        <View style={s.fila}><Text style={{ flex: 1, fontFamily: "Helvetica-Bold" }}>Total recomendado</Text><Text style={{ width: 50, textAlign: "right", fontFamily: "Helvetica-Bold" }}>{a.propuesta.horasRecomendadas} h</Text></View>
        <Pie s={s} m={m} a={a as Analisis} tipo="Informe para el cliente" />
      </Page>
    </Document>
  );
}

function InsumoInterno({ m, a, c }: { m: MarcaTenant; a: Analisis; c: ContenidoInforme }) {
  const s = estilos(m);
  const p = a.propuesta;
  const filas = a.participantes.filter((x) => x.resultado.completo).sort((x, y) => (x.resultado.total ?? 0) - (y.resultado.total ?? 0));
  return (
    <Document title={`Insumo interno · ${a.oportunidad.cliente}`} author={m.nombre}>
      <Page size="A4" style={s.pag}>
        <View style={s.banda}>
          <Text style={s.marca}>{m.nombre} · uso interno</Text>
          <Text style={s.titulo}>Programa propuesto · {a.oportunidad.cliente}</Text>
          <Text style={s.sub}>Contiene datos nominales. No compartir con el cliente.</Text>
        </View>
        <Secciones s={s} c={c} />
        <Text style={s.h2}>Horas: recomendadas frente a disponibles</Text>
        <Text style={s.p}>
          Recomendadas {p.horasRecomendadas} h · disponibles {p.horasDisponibles ?? "-"} h
          {p.diferencia !== null && p.diferencia !== 0 ? ` · ${p.diferencia > 0 ? "faltan" : "sobran"} ${Math.abs(p.diferencia)} h` : ""}
        </Text>
        {p.notas.map((n) => <Text key={n} style={s.aviso}>{n}</Text>)}
        <Text style={s.h2}>Módulos</Text>
        {p.modulos.map((mo) => (
          <View key={mo.codigo} style={{ marginBottom: 8 }} wrap={false}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{mo.nombre} · {mo.horas} h</Text>
            <Text style={{ color: "#667085", fontSize: 8 }}>Señal: {mo.motivo}</Text>
            <Text>Objetivos: {mo.objetivos.join("; ")}</Text>
            <Text>Actividades: {mo.actividades.join("; ")}</Text>
            <Text>Evidencia: {mo.evidencia}</Text>
          </View>
        ))}
        {p.rutas && <Text style={s.p}>Rutas por nivel: {p.rutas.map((r) => `${r.nivel} ${r.n}`).join(" · ")}</Text>}
        <Text style={s.h2} break>Segmentación de participantes</Text>
        <View style={s.fila}>
          <Text style={[s.th, { flex: 1 }]}>Participante</Text>
          <Text style={[s.th, { width: 70 }]}>Nivel</Text>
          <Text style={[s.th, { width: 40, textAlign: "right" }]}>Total</Text>
          <Text style={[s.th, { width: 80, textAlign: "right" }]}>Seguridad</Text>
        </View>
        {filas.map((x) => (
          <View key={x.id} style={s.fila} wrap={false}>
            <Text style={{ flex: 1 }}>{x.identificador}</Text>
            <Text style={{ width: 70 }}>{x.resultado.nivel}</Text>
            <Text style={{ width: 40, textAlign: "right" }}>{x.resultado.total}</Text>
            <Text style={{ width: 80, textAlign: "right", color: x.resultado.alertas.length ? "#c0392b" : "#667085" }}>{x.resultado.alertas.length ? "Alerta" : "-"}</Text>
          </View>
        ))}
        <Pie s={s} m={m} a={a} tipo="Insumo interno" />
      </Page>
    </Document>
  );
}

export async function pdfCliente(m: MarcaTenant, a: Analisis, c: ContenidoInforme) {
  const { participantes: _fuera, ...agregado } = a;
  return renderToBuffer(<InformeCliente m={m} a={agregado} c={c} />);
}

export async function pdfInterno(m: MarcaTenant, a: Analisis, c: ContenidoInforme) {
  return renderToBuffer(<InsumoInterno m={m} a={a} c={c} />);
}
