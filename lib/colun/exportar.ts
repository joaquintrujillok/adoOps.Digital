// Colún · exportación del contraste: una fila por evaluación de cierre enviada,
// con su línea base al lado y las 28 respuestas traducidas a texto.
//
// Recibe los mismos pares que la vista, ya filtrados: el archivo trae
// exactamente a las personas que se ven en pantalla. No incluye la clave de los
// casos. Funciones puras: se prueban en `tests/colun-salida.test.ts`.

import { matrizActualizada, type Par } from "./contraste";
import { legible, PREGUNTAS, TIPOS_TIEMPO, type Tiempos } from "./instrumento-salida";
import { DIMENSIONES, textoOpcion, type CampoOpcion, type ConfigMatriz, type Participante } from "./modelo";
import { EJERCICIOS_SALIDA } from "./salida";
import type { Celda } from "./xlsx";

const FECHA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" });
const fecha = (iso: string | null | undefined) => (iso ? FECHA.format(new Date(iso)) : null);

const ADOPCION: { titulo: string; salida: string; campo: CampoOpcion; de: (p: Participante) => string | string[] }[] = [
  { titulo: "Frecuencia de uso", salida: "p16", campo: "frecuencia", de: (p) => p.frecuencia },
  { titulo: "Tareas en que usa IA", salida: "p17", campo: "usos", de: (p) => p.usos },
  { titulo: "Autonomía", salida: "p18", campo: "autonomia", de: (p) => p.autonomia },
  { titulo: "Dificultades", salida: "p19", campo: "barreras", de: (p) => p.barreras },
  { titulo: "Acceso a Gemini", salida: "p20", campo: "acceso_gemini", de: (p) => p.accesoGemini },
];
const textos = (campo: CampoOpcion, v: unknown) =>
  (Array.isArray(v) ? v : v ? [v] : []).map((l) => textoOpcion(campo, l as string)).join(" | ") || null;

const ESTADO_PUNTAJE = (x: Par) =>
  x.s.pendientes.length ? "Pendiente" : x.s.preliminares.length ? "Preliminar (IA)" : "Revisado";

/** Antes y después por persona. Sin pareja o sin corrección: celda vacía, nunca cero. */
export function tablaContraste(pares: Par[], cfg: ConfigMatriz): Celda[][] {
  const matriz = new Map(matrizActualizada(pares, cfg).map((m) => [m.par.f.id, m]));
  const cab = [
    "Correo",
    "En la línea base",
    "Correo en la línea base",
    "Gerencia",
    "Cargo",
    "Bloque cursado",
    "Fecha inicial",
    "Fecha de cierre",
    "Puntaje de cierre",
    "Revisión línea base",
    "Total inicial (/100)",
    "Total cierre (/100)",
    "Diferencia",
    "Lectura",
    "Nivel inicial",
    "Nivel cierre",
    ...DIMENSIONES.flatMap((d) => [`${d.nombre} inicial (/${d.max})`, `${d.nombre} cierre (/${d.max})`]),
    "Casos inicial (/50)",
    "Casos cierre (/50)",
    ...EJERCICIOS_SALIDA.flatMap((e) => [`Ejercicio ${e.inicial.slice(2)} inicial (/${e.max})`, `Ejercicio ${e.id.slice(2)} cierre (/${e.max})`]),
    "Cuadrante inicial",
    "Cuadrante cierre",
    ...ADOPCION.flatMap((a) => [`${a.titulo} inicial`, `${a.titulo} cierre`]),
  ];
  const filas = pares.map((x): Celda[] => {
    const { f, s, p } = x;
    const m = matriz.get(f.id);
    const d = p && s.total !== null ? s.total - p.total : null;
    return [
      f.correo,
      p ? "Sí" : "No",
      p?.correo,
      p?.gerencia,
      p?.cargo,
      legible("p2", f.respuestas.p2),
      fecha(p?.respondidoEn),
      fecha(f.completadoEn),
      ESTADO_PUNTAJE(x),
      p ? (p.revision === "preliminar" ? "Preliminar (IA)" : p.revision === "revisada" ? "Revisada" : "Con segunda revisión") : null,
      p?.total,
      s.total,
      d,
      d === null ? null : d > 0 ? "mejora" : d < 0 ? "empeora" : "sin cambio",
      p?.nivel,
      s.nivel,
      ...DIMENSIONES.flatMap((dim) => [p?.dimensiones[dim.id], s.dimensiones[dim.id]]),
      p?.casosTotal,
      s.casosTotal,
      ...EJERCICIOS_SALIDA.flatMap((e) => [p?.[e.inicial].total, s.ejercicios[e.id]]),
      m?.antes,
      m?.despues,
      ...ADOPCION.flatMap((a) => [p ? textos(a.campo, a.de(p)) : null, textos(a.campo, f.respuestas[a.salida])]),
    ];
  });
  return [cab, ...filas];
}

/** Las 28 respuestas como texto. La 24 y la 25 van abiertas en columnas para poder filtrarlas. */
export function tablaRespuestas(pares: Par[]): Celda[][] {
  const cab: string[] = [];
  for (const p of PREGUNTAS) {
    if (p.tipo === "tiempos")
      cab.push(`P${p.n}. Minutos antes`, `P${p.n}. Minutos después`, `P${p.n}. Veces al mes`, `P${p.n}. Origen del dato`, `P${p.n}. Comentario`);
    else if (p.tipo === "cuadricula") cab.push(...p.filas!.map((f) => `P${p.n}. Cambio en ${f.texto}`));
    else cab.push(`P${p.n}. ${p.enunciado}`);
  }
  const filas = pares.map(({ f }) =>
    PREGUNTAS.flatMap((p): Celda[] => {
      const v = f.respuestas[p.id];
      if (p.tipo === "correo") return [f.correo];
      if (p.tipo === "tiempos") {
        const t = v as Tiempos | undefined;
        return [t?.antes, t?.despues, t?.frecuencia, TIPOS_TIEMPO.find((x) => x.valor === t?.tipo)?.texto, t?.comentario];
      }
      if (p.tipo === "cuadricula")
        return p.filas!.map((fila) => p.opciones!.find((o) => o.valor === (v as Record<string, string> | undefined)?.[fila.id])?.texto);
      return [v === undefined || v === "" ? null : legible(p.id, v)];
    }),
  );
  return [cab, ...filas];
}

/** Todo en una sola tabla, para el CSV. El correo no se repite. */
export function tablaCompleta(pares: Par[], cfg: ConfigMatriz): Celda[][] {
  const r = tablaRespuestas(pares);
  return tablaContraste(pares, cfg).map((fila, i) => [...fila, ...r[i].slice(1)]);
}

/**
 * CSV con `;` y BOM: Excel en español lo abre en columnas y con tildes. Un texto
 * que empieza con = + - @ lleva un apóstrofo delante: lo escribió alguien en un
 * formulario público y Excel lo ejecutaría como fórmula.
 */
export function csv(tabla: Celda[][]): string {
  const celda = (v: Celda) => {
    if (v === null || v === undefined) return "";
    if (typeof v === "number") return String(v).replace(".", ",");
    const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + tabla.map((f) => f.map(celda).join(";")).join("\r\n") + "\r\n";
}
