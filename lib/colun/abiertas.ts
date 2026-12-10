// Colún · lectura de las respuestas abiertas de la evaluación de salida.
//
// Pregunta 28 (qué necesitan para seguir) se agrupa por temas con palabras
// clave: es una clasificación automática, transparente y repetible, no un
// análisis de contenido. Una respuesta puede caer en varios temas, por eso los
// porcentajes no suman 100. Cada tema muestra citas para que quien lea juzgue.
//
// Preguntas 21 y 23 (el caso aplicado) no se resumen: se listan como casos
// declarados para el portafolio, con su estado (P22) y su evidencia (P26).
//
// Funciones puras: se prueban en `tests/colun-salida.test.ts`.

import type { Respuestas } from "./instrumento-salida";

export interface Tema {
  id: string;
  nombre: string;
  patron: RegExp;
}

// El orden importa solo para mostrar. Los patrones van sin tildes: el texto se
// normaliza antes de comparar.
export const TEMAS_P28: Tema[] = [
  { id: "practica", nombre: "Más práctica, ejemplos y casos aplicados", patron: /practic|ejercicio|ejemplo|casos? (real|practic|aplicad|especific)|taller|hacer|aplicable/ },
  { id: "area", nombre: "Formación por área, cargo o función", patron: /\bareas?\b|cargo|gerencia|departamento|funcion|segun (el|la|su|cada)|cada uno/ },
  { id: "tiempo", nombre: "Tiempo protegido y horario para formarse", patron: /tiempo|horario|jornada|agenda|asincron|hrs|concentracion|dia a dia/ },
  { id: "herramientas", nombre: "Acceso a herramientas y licencias", patron: /acceso|licencia|\bpro\b|herramientas? (corporativ|autoriz|mas alla)|big ?query|claude|antigravity|cuenta|modelos avanzados/ },
  { id: "avanzado", nombre: "Contenido avanzado: automatización, scripts, agentes", patron: /avanzad|script|automatiz|agente|\bapi|python|program|desarroll|integracion|big ?query|data studio/ },
  { id: "datos", nombre: "Reglas claras sobre datos y uso seguro", patron: /datos? (autoriz|operativ|interno)|autorizad|segur|confidencial|lineamiento|gobernanza|resguard/ },
  { id: "fundamentos", nombre: "Fundamentos: prompts, capacidades, primeros pasos", patron: /prompt|instruccion|capacidades|inicio|basic|tips|entender/ },
  { id: "continuidad", nombre: "Continuidad de la formación", patron: /seguir (implementando|interactuando|con)|continu|nuevos cursos|mas cursos|capacitaciones/ },
];

const normalizar = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/** Sin contenido útil: vacía, un punto, "no sé", "ninguna". */
export function sinContenido(t: unknown): boolean {
  if (typeof t !== "string") return true;
  const n = normalizar(t).replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  return n.length < 3 || /^(no( lo)? se|ninguna?( sugerencia)?|n c|na|no aplica|nada|no)$/.test(n);
}

export interface ResultadoTema {
  id: string;
  nombre: string;
  n: number;
  pct: number;
  citas: { id: number; texto: string }[];
}

export interface FilaAbierta {
  id: number;
  respuestas: Respuestas;
}

/** Temas de la pregunta 28 sobre quienes escribieron algo con contenido. */
export function temasP28(filas: FilaAbierta[], maxCitas = 3) {
  const conTexto = filas.filter((f) => !sinContenido(f.respuestas.p28));
  const temas: ResultadoTema[] = TEMAS_P28.map((t) => {
    const xs = conTexto.filter((f) => t.patron.test(normalizar(f.respuestas.p28 as string)));
    return {
      id: t.id,
      nombre: t.nombre,
      n: xs.length,
      pct: conTexto.length ? (xs.length / conTexto.length) * 100 : 0,
      // Las citas más breves primero: se leen de un vistazo.
      citas: [...xs]
        .sort((a, b) => (a.respuestas.p28 as string).length - (b.respuestas.p28 as string).length)
        .slice(0, maxCitas)
        .map((f) => ({ id: f.id, texto: (f.respuestas.p28 as string).trim() })),
    };
  }).sort((a, b) => b.n - a.n);
  const sinTema = conTexto.filter((f) => !TEMAS_P28.some((t) => t.patron.test(normalizar(f.respuestas.p28 as string)))).length;
  return { total: filas.length, conTexto: conTexto.length, sinTema, temas };
}

/** Casos declarados: P22 D, E o F (probado en tarea real o más) con algo escrito en P21. */
export function casosDeclarados(filas: FilaAbierta[]) {
  return filas
    .filter((f) => ["D", "E", "F"].includes(f.respuestas.p22 as string) && !sinContenido(f.respuestas.p21))
    .sort((a, b) => (b.respuestas.p22 as string).localeCompare(a.respuestas.p22 as string));
}
