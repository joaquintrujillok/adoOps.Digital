// Presentación para el cliente (.pptx) con la marca del tenant.
//
// Es la "plantilla Enovus": colores y logotipo salen de `diag_tenants.marca`,
// la tipografía es Montserrat (la del sitio de Enovus; si no está instalada,
// PowerPoint la reemplaza). Todo es editable en PowerPoint, incluido el
// gráfico de dimensiones, que es un gráfico nativo y no una imagen.
//
// Igual que el PDF del cliente: solo cifras agregadas. Nunca recibe ni
// muestra identificadores de participantes.

import PptxGenJS from "pptxgenjs";
import type { MarcaTenant } from "@/db/diag";
import type { Analisis } from "./datos";

type Datos = Omit<Analisis, "participantes">;
export interface Vendedor {
  nombre: string;
  email: string;
}

const FUENTE = "Montserrat";
const W = 13.333;
const H = 7.5;
const X = 0.7; // margen lateral
const hex = (c: string) => c.replace("#", "").slice(0, 6).toUpperCase();

function fechaLarga(d: Date) {
  return d.toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" });
}

export async function presentacionCliente(marca: MarcaTenant, a: Datos, vendedor: Vendedor): Promise<Buffer> {
  const P = hex(marca.colorPrimario);
  const ACC = hex(marca.colorAcento);
  const TXT = hex(marca.colorTexto);
  const MUTE = "6B6B6B";
  const SOFT = "F1F1F5";
  const ROJO = "C0392B";
  const ag = a.agregado;
  const pub = a.aplicacion.publicado;
  const lev = a.oportunidad.levantamiento;
  const cliente = a.oportunidad.cliente;
  const fecha = fechaLarga(a.aplicacion.cerradaEn ?? new Date());

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = marca.nombre;
  pptx.company = marca.nombre;
  pptx.title = `Diagnóstico de IA generativa · ${cliente}`;
  pptx.theme = { headFontFace: FUENTE, bodyFontFace: FUENTE };

  const logo = (s: PptxGenJS.Slide, x: number, y: number, h: number, sobreColor: boolean) => {
    if (marca.logoUrl?.startsWith("data:image")) {
      s.addImage({ data: marca.logoUrl, x, y, h, w: h * 4.2, sizing: { type: "contain", w: h * 4.2, h } });
    } else {
      s.addText(marca.nombre, { x, y, h, w: 4, fontFace: FUENTE, fontSize: Math.round(h * 34), bold: true, color: sobreColor ? "FFFFFF" : P, margin: 0 });
    }
  };

  pptx.defineSlideMaster({
    title: "CONTENIDO",
    background: { color: "FFFFFF" },
    objects: [
      { rect: { x: 0, y: 0, w: 0.18, h: H, fill: { color: P } } },
      { line: { x: X, y: H - 0.55, w: W - 2 * X, h: 0, line: { color: "E2E2E2", width: 0.75 } } },
      { text: { text: `${cliente} · Diagnóstico de IA generativa`, options: { x: X, y: H - 0.5, w: 8, h: 0.35, fontFace: FUENTE, fontSize: 9, color: MUTE, margin: 0 } } },
    ],
    slideNumber: { x: W - X - 0.5, y: H - 0.5, w: 0.5, h: 0.35, fontFace: FUENTE, fontSize: 9, color: MUTE, align: "right" },
  });

  const titulo = (s: PptxGenJS.Slide, t: string, bajada?: string) => {
    s.addText(t, { x: X, y: 0.45, w: W - 2 * X - 2.6, h: 0.9, fontFace: FUENTE, fontSize: 28, bold: true, color: TXT, valign: "top", margin: 0, fit: "shrink" });
    if (bajada) s.addText(bajada, { x: X, y: 1.35, w: W - 2 * X - 2.6, h: 0.5, fontFace: FUENTE, fontSize: 13, color: MUTE, valign: "top", margin: 0 });
    logo(s, W - X - 2.2, 0.5, 0.42, false);
  };

  // ── 1. Portada ────────────────────────────────────────────────────────────
  {
    const s = pptx.addSlide();
    s.background = { color: P };
    s.addShape(pptx.ShapeType.ellipse, { x: W - 4.6, y: -1.6, w: 6.2, h: 6.2, fill: { color: "FFFFFF", transparency: 90 }, line: { type: "none" } });
    s.addShape(pptx.ShapeType.ellipse, { x: W - 2.6, y: 3.9, w: 4.2, h: 4.2, fill: { color: ACC }, line: { type: "none" } });
    logo(s, X, 0.6, 0.5, true);
    s.addText("Diagnóstico de IA generativa", { x: X, y: 2.3, w: 8.6, h: 1.0, fontFace: FUENTE, fontSize: 40, bold: true, color: "FFFFFF", margin: 0 });
    s.addText(cliente, { x: X, y: 3.3, w: 8.6, h: 0.7, fontFace: FUENTE, fontSize: 24, color: "FFFFFF", margin: 0 });
    s.addText(`Resultados y programa recomendado · ${fecha}`, { x: X, y: 4.1, w: 8.6, h: 0.5, fontFace: FUENTE, fontSize: 14, color: "FFFFFF", transparency: 15, margin: 0 });
  }

  // ── 2. Qué hicimos ────────────────────────────────────────────────────────
  {
    const s = pptx.addSlide({ masterName: "CONTENIDO" });
    titulo(s, "Qué medimos y cómo", lev.a02?.objetivo ? `Objetivo: ${lev.a02.objetivo.replace(/\.+$/, "")}.` : undefined);
    const tarjetas = [
      { cifra: `${pub.items.length}`, texto: "casos situacionales: decisiones reales del trabajo, con una alternativa correcta y la opción “No sé”" },
      { cifra: `${pub.contexto.length}`, texto: "preguntas de contexto: uso actual, herramientas y autonomía declarada (no suman puntaje)" },
      { cifra: `${pub.dimensiones.length}`, texto: `dimensiones evaluadas: ${pub.dimensiones.map((d) => d.nombre).join(", ")}` },
    ];
    tarjetas.forEach((t, i) => {
      const x = X + i * 4.05;
      s.addShape(pptx.ShapeType.roundRect, { x, y: 2.3, w: 3.75, h: 3.3, fill: { color: SOFT }, line: { type: "none" }, rectRadius: 0.12 });
      s.addText(t.cifra, { x: x + 0.3, y: 2.5, w: 3.2, h: 1.1, fontFace: FUENTE, fontSize: 54, bold: true, color: P, margin: 0 });
      s.addText(t.texto, { x: x + 0.3, y: 3.7, w: 3.2, h: 1.7, fontFace: FUENTE, fontSize: 14, color: TXT, valign: "top", margin: 0 });
    });
    s.addText("El diagnóstico no es una evaluación de desempeño: no entrega notas individuales y el informe es agregado, sin nombres.", {
      x: X, y: 6.0, w: W - 2 * X, h: 0.45, fontFace: FUENTE, fontSize: 12, italic: true, color: MUTE, margin: 0,
    });
  }

  // ── 3. Resultado general ──────────────────────────────────────────────────
  {
    const s = pptx.addSlide({ masterName: "CONTENIDO" });
    titulo(s, "Resultado general", `${ag.completos} de ${ag.invitados} personas respondieron (${Math.round(ag.cobertura * 100)} %).`);
    const kpis = [
      { v: `${ag.totalPromedio ?? "—"}`, l: "Puntaje promedio (0–100)", c: P },
      { v: `${Math.round(ag.cobertura * 100)} %`, l: "Participación", c: P },
      { v: `${ag.seguridad.pct} %`, l: "Con alerta en uso seguro", c: ag.seguridad.pct > 0 ? ROJO : P },
    ];
    kpis.forEach((k, i) => {
      const x = X + i * 4.05;
      s.addText(k.v, { x, y: 2.1, w: 3.75, h: 1.0, fontFace: FUENTE, fontSize: 48, bold: true, color: k.c, margin: 0 });
      s.addText(k.l, { x, y: 3.1, w: 3.75, h: 0.4, fontFace: FUENTE, fontSize: 13, color: MUTE, margin: 0 });
    });
    s.addText("Distribución por nivel", { x: X, y: 4.0, w: 6, h: 0.4, fontFace: FUENTE, fontSize: 14, bold: true, color: TXT, margin: 0 });
    const colores = [ROJO, ACC, P, "1F8A4C"];
    let xx = X;
    const ancho = W - 2 * X;
    ag.niveles.forEach((n, k) => {
      const w = (ancho * n.pct) / 100;
      if (w <= 0) return;
      s.addShape(pptx.ShapeType.rect, { x: xx, y: 4.5, w, h: 0.6, fill: { color: colores[k % colores.length] }, line: { type: "none" } });
      if (n.pct >= 8) s.addText(`${Math.round(n.pct)} %`, { x: xx, y: 4.5, w, h: 0.6, fontFace: FUENTE, fontSize: 13, bold: true, color: "FFFFFF", align: "center", margin: 0 });
      xx += w;
    });
    const filas = ag.niveles.map((n, k) => {
      const def = pub.niveles.find((x) => x.nombre === n.nombre);
      return [
        { text: "■ ", options: { color: colores[k % colores.length], fontSize: 14 } },
        { text: `${n.nombre} `, options: { bold: true } },
        { text: `(${n.n} personas) — ${def?.ruta ?? ""}`, options: { color: MUTE, breakLine: true } },
      ];
    });
    s.addText(filas.flat() as PptxGenJS.TextProps[], { x: X, y: 5.3, w: ancho, h: 1.2, fontFace: FUENTE, fontSize: 12, color: TXT, valign: "top", margin: 0, paraSpaceAfter: 4 });
  }

  // ── 4. Logro por dimensión (gráfico nativo, editable) ─────────────────────
  {
    const s = pptx.addSlide({ masterName: "CONTENIDO" });
    titulo(s, "Logro por dimensión", "Porcentaje de logro promedio del grupo en cada dimensión.");
    const dims = [...ag.dimensiones].reverse();
    s.addChart(pptx.ChartType.bar, [{ name: "Logro", labels: dims.map((d) => d.nombre), values: dims.map((d) => d.pct) }], {
      x: X, y: 1.95, w: 7.6, h: 4.7, barDir: "bar",
      chartColors: dims.map((d) => (d.pct < 60 ? ROJO : P)),
      valAxisMaxVal: 100, valAxisMinVal: 0, valAxisLabelFontSize: 10, valAxisLabelFontFace: FUENTE,
      catAxisLabelFontSize: 13, catAxisLabelFontFace: FUENTE, catAxisLabelColor: TXT,
      showValue: true, dataLabelFormatCode: '0.0" %"', dataLabelFontSize: 12, dataLabelFontFace: FUENTE, dataLabelColor: TXT,
      valGridLine: { color: "E2E2E2", style: "solid", size: 0.5 }, catGridLine: { style: "none" },
      barGapWidthPct: 60, showLegend: false,
    });
    const baja = ag.dimensiones.filter((d) => d.pct < 60).map((d) => d.nombre);
    const lectura = [
      baja.length ? `Bajo 60 %: ${baja.join(", ")}.` : "Todas las dimensiones superan el 60 %.",
      ag.seguridad.pct > 0
        ? `${ag.seguridad.pct} % del grupo queda bajo el umbral en uso seguro, aunque su puntaje total sea alto. Por eso se mide como alerta aparte.`
        : "Nadie quedó con alerta en uso seguro.",
    ];
    s.addShape(pptx.ShapeType.roundRect, { x: 8.75, y: 2.1, w: W - X - 8.75, h: 3.6, fill: { color: SOFT }, line: { type: "none" }, rectRadius: 0.12 });
    s.addText(lectura.map((t) => ({ text: t, options: { bullet: { indent: 14 }, breakLine: true } })), {
      x: 9.0, y: 2.3, w: W - X - 9.25, h: 3.2, fontFace: FUENTE, fontSize: 14, color: TXT, valign: "top", margin: 0, paraSpaceAfter: 10,
    });
  }

  // ── 5. Lo que encontramos ─────────────────────────────────────────────────
  {
    const s = pptx.addSlide({ masterName: "CONTENIDO" });
    titulo(s, "Lo que encontramos", "Señales que orientan el diseño del programa.");
    const enc = a.activaciones.filter((x) => x.encendida);
    const items = enc.length
      ? enc.map((x) => ({ t: x.regla.senal, d: x.motivo }))
      : [{ t: "Sin brechas marcadas", d: "Ninguna señal superó su umbral. El programa se define junto con el equipo." }];
    items.slice(0, 4).forEach((it, i) => {
      const y = 2.15 + i * 1.08;
      s.addShape(pptx.ShapeType.ellipse, { x: X, y: y + 0.08, w: 0.42, h: 0.42, fill: { color: P }, line: { type: "none" } });
      s.addText(`${i + 1}`, { x: X, y: y + 0.08, w: 0.42, h: 0.42, fontFace: FUENTE, fontSize: 13, bold: true, color: "FFFFFF", align: "center", margin: 0 });
      s.addText([{ text: it.t, options: { bold: true, breakLine: true } }, { text: it.d, options: { color: MUTE } }], {
        x: X + 0.65, y, w: W - 2 * X - 0.65, h: 0.95, fontFace: FUENTE, fontSize: 14, color: TXT, valign: "top", margin: 0,
      });
    });
  }

  // ── 6. Programa recomendado ───────────────────────────────────────────────
  {
    const s = pptx.addSlide({ masterName: "CONTENIDO" });
    const pr = a.propuesta;
    const bajada =
      pr.horasDisponibles !== null
        ? `${pr.horasRecomendadas} horas recomendadas · ${pr.horasDisponibles} horas disponibles según lo conversado.`
        : `${pr.horasRecomendadas} horas recomendadas.`;
    titulo(s, "Programa recomendado", bajada);
    const cab = ["Módulo", "Qué logra", "Horas"].map((t) => ({ text: t, options: { bold: true, color: "FFFFFF", fill: { color: P } } }));
    const filas: PptxGenJS.TableRow[] = pr.modulos.map((m) => [
      { text: m.nombre, options: { bold: true } },
      { text: m.objetivos.slice(0, 2).join(" · "), options: {} },
      { text: `${m.horas} h`, options: { align: "right" as const } },
    ]);
    filas.push([{ text: "Total", options: { bold: true } }, { text: "", options: {} }, { text: `${pr.horasRecomendadas} h`, options: { align: "right" as const, bold: true } }]);
    s.addTable([cab, ...filas], {
      x: X, y: 2.1, w: W - 2 * X, colW: [3.6, W - 2 * X - 3.6 - 1.2, 1.2], fontFace: FUENTE, fontSize: 13, color: TXT,
      border: { type: "solid", color: "E2E2E2", pt: 0.75 }, valign: "middle", margin: 0.08, autoPage: false,
    });
    if (pr.rutas) {
      s.addText(`Rutas por nivel: ${pr.rutas.map((r) => `${r.nivel} (${r.n})`).join(" · ")}. Base común y actividades de distinta profundidad.`, {
        x: X, y: 6.2, w: W - 2 * X, h: 0.4, fontFace: FUENTE, fontSize: 12, color: MUTE, margin: 0,
      });
    }
  }

  // ── 7. Próximos pasos ─────────────────────────────────────────────────────
  {
    const s = pptx.addSlide({ masterName: "CONTENIDO" });
    titulo(s, "Próximos pasos");
    const pasos = [
      ["Validar el programa", "Revisar módulos, horas y prioridades con el equipo de " + cliente + "."],
      ["Definir grupos y calendario", lev.a10?.modalidad ? `Modalidad ${lev.a10.modalidad.toLowerCase()}${lev.a10.fechas ? `, ${lev.a10.fechas}` : ""}.` : "Modalidad, fechas y tamaño de los grupos."],
      ["Comenzar la formación", "Partir por lo transversal y luego las rutas por nivel."],
      ["Medir el avance", "Repetir el diagnóstico al cierre para comparar con esta línea base."],
    ];
    pasos.forEach(([t, d], i) => {
      const x = X + i * 3.05;
      s.addShape(pptx.ShapeType.rect, { x, y: 2.2, w: 2.85, h: 0.1, fill: { color: i === 0 ? ACC : P }, line: { type: "none" } });
      s.addText(`${i + 1}`, { x, y: 2.5, w: 2.85, h: 0.8, fontFace: FUENTE, fontSize: 36, bold: true, color: P, margin: 0 });
      s.addText([{ text: t, options: { bold: true, breakLine: true } }, { text: d, options: { color: MUTE } }], {
        x, y: 3.35, w: 2.75, h: 2.4, fontFace: FUENTE, fontSize: 14, color: TXT, valign: "top", margin: 0, paraSpaceAfter: 6,
      });
    });
  }

  // ── 8. Cierre ─────────────────────────────────────────────────────────────
  {
    const s = pptx.addSlide();
    s.background = { color: P };
    logo(s, X, 0.6, 0.5, true);
    s.addText("Gracias", { x: X, y: 2.6, w: 8, h: 1.0, fontFace: FUENTE, fontSize: 44, bold: true, color: "FFFFFF", margin: 0 });
    s.addText([{ text: vendedor.nombre, options: { bold: true, breakLine: true } }, { text: vendedor.email }], {
      x: X, y: 3.8, w: 8, h: 0.9, fontFace: FUENTE, fontSize: 16, color: "FFFFFF", margin: 0,
    });
    s.addText("Cortes de nivel y umbrales en etapa piloto.", { x: X, y: H - 0.8, w: 8, h: 0.4, fontFace: FUENTE, fontSize: 10, color: "FFFFFF", transparency: 30, margin: 0 });
  }

  return (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
}
