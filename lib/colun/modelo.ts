// Colún · IA en acción — tipos, textos y reglas del diagnóstico inicial.
//
// Los textos de las opciones son los de `meta.opciones` del insumo y los del
// instrumento del 25-oct-2026. No se reescriben: el contraste depende de que se
// lea lo mismo que se preguntó.

export type Letra = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I";

export const NIVELES = [
  { nombre: "Inicial", min: 0, max: 39, lectura: "Requiere fundamentos y acompañamiento para aplicar IA." },
  { nombre: "En desarrollo", min: 40, max: 59, lectura: "Resuelve parte de los casos; necesita reforzar aplicación y criterio." },
  { nombre: "Aplicado", min: 60, max: 79, lectura: "Puede abordar tareas y procesos acotados con controles." },
  { nombre: "Consolidado", min: 80, max: 100, lectura: "Evidencia estructuración de soluciones y criterio transversal." },
] as const;
export type Nivel = (typeof NIVELES)[number]["nombre"];
export const NOMBRES_NIVEL = NIVELES.map((n) => n.nombre) as Nivel[];

export function nivelDe(total: number): Nivel {
  return (NIVELES.find((n) => total >= n.min && total <= n.max) ?? NIVELES[0]).nombre;
}

export const DIMENSIONES = [
  { id: "instrucciones_validacion", nombre: "Instrucciones y validación", corto: "Instrucciones", max: 30 },
  { id: "procesos_soluciones", nombre: "Procesos y soluciones", corto: "Procesos", max: 40 },
  { id: "seguridad_criterio", nombre: "Seguridad y criterio", corto: "Seguridad", max: 15 },
  { id: "asistentes", nombre: "Asistentes especializados", corto: "Asistentes", max: 15 },
] as const;
export type DimensionId = (typeof DIMENSIONES)[number]["id"];

export const COMPONENTES = [
  { id: "casos", nombre: "Casos situacionales (12–21)", max: 50 },
  { id: "ej22", nombre: "Ejercicio 22 · instrucción", max: 20 },
  { id: "ej23", nombre: "Ejercicio 23 · análisis de proceso", max: 20 },
  { id: "ej24", nombre: "Ejercicio 24 · diseño de asistente", max: 10 },
] as const;

/** Pregunta inicial → clave, criterio y dimensión. Solo servidor y tablero. */
export const CASOS = [
  { p: "p12", clave: "C", criterio: "Instrucción con audiencia, fuente y límites.", dim: "instrucciones_validacion" },
  { p: "p13", clave: "B", criterio: "Comprobación de fuentes, cifras y conclusiones.", dim: "instrucciones_validacion" },
  { p: "p14", clave: "A", criterio: "Calidad y significado de los datos.", dim: "procesos_soluciones" },
  { p: "p15", clave: "D", criterio: "Autorización y minimización de información.", dim: "seguridad_criterio" },
  { p: "p16", clave: "B", criterio: "Las fuentes no autorizan acciones externas.", dim: "seguridad_criterio" },
  { p: "p17", clave: "A", criterio: "Revisión y responsabilidad humana.", dim: "seguridad_criterio" },
  { p: "p18", clave: "C", criterio: "Problema y proceso antes de elegir la solución.", dim: "procesos_soluciones" },
  { p: "p19", clave: "D", criterio: "Comparación de resultados del trabajo.", dim: "procesos_soluciones" },
  { p: "p20", clave: "B", criterio: "Asistente con objetivo, contexto y controles.", dim: "asistentes" },
  { p: "p21", clave: "A", criterio: "Valor, factibilidad, datos y riesgo.", dim: "procesos_soluciones" },
] as const;

export const CRITERIOS_EJERCICIO = {
  ej22: ["Objetivo y audiencia", "Fuentes, definiciones y contexto", "Formato y contenido del entregable", "Fechas faltantes, comprobación y límites a la invención"],
  ej23: ["Problema, usuario y proceso actual", "Información y disponibilidad", "Aporte específico de IA y control", "Métrica y comparación antes y después"],
  ej24: ["Propósito, contexto y fuentes", "Salida, límites y revisión humana"],
} as const;

export const BLOQUES = [
  {
    id: "productividad",
    nombre: "Productividad y optimización de procesos",
    requisitos: "Total ≥60; instrucciones ≥18/30; ejercicio 22 ≥10/20; seguridad ≥10/15; pregunta 15 correcta.",
  },
  {
    id: "diseno",
    nombre: "Diseño de soluciones y oportunidades de negocio",
    requisitos: "Todo lo anterior; total ≥75; procesos ≥28/40; ejercicio 23 ≥15/20; asistentes ≥10/15.",
  },
] as const;

export const OPCIONES = {
  acceso_gemini: { A: "Accedo y puedo utilizarlo", B: "Accedo, con funciones restringidas", C: "No tengo acceso", D: "No lo sé" },
  frecuencia: {
    A: "Nunca",
    B: "Menos de una vez por semana",
    C: "Una o dos veces por semana",
    D: "Tres o más veces por semana",
    E: "Todos los días o casi todos",
  },
  usos: {
    A: "Redactar o mejorar comunicaciones",
    B: "Resumir o comparar documentos",
    C: "Analizar datos o planillas",
    D: "Investigar y contrastar fuentes",
    E: "Preparar presentaciones o informes",
    F: "Crear un Gem o asistente especializado",
    G: "Conectar pasos de un proceso o automatizar tareas",
    H: "Ninguna de las anteriores",
  },
  autonomia: {
    A: "Necesito ayuda para comenzar",
    B: "Puedo hacer consultas simples",
    C: "Puedo aportar contexto, archivos e iterar",
    D: "Puedo organizar un flujo de trabajo y comprobar su resultado",
    E: "Puedo configurar asistentes reutilizables y definir controles",
  },
  barreras: {
    A: "No sé qué tareas conviene abordar",
    B: "Me cuesta redactar instrucciones o dar contexto",
    C: "No confío en la exactitud de las respuestas",
    D: "Dudas sobre qué información puedo utilizar",
    E: "No tengo acceso o permisos suficientes",
    F: "Me falta tiempo para practicar",
    G: "Me cuesta integrarla con las herramientas de trabajo",
    H: "No encuentro dificultades relevantes",
    I: "Otra",
  },
  intereses: {
    A: "Documentos y comunicaciones",
    B: "Datos, planillas e informes de gestión",
    C: "Investigación y trabajo con fuentes",
    D: "Mejora de procesos y tareas recurrentes",
    E: "Gems y asistentes especializados",
    F: "Diseño y priorización de soluciones de negocio",
  },
  info_tarea: {
    A: "Ordenada y accesible en herramientas autorizadas",
    B: "Dispersa entre archivos o personas",
    C: "Requiere limpieza o actualización",
    D: "No tengo acceso suficiente",
    E: "Todavía no identifico una tarea",
  },
  disposicion: {
    A: "Prefiero primero aprender y ganar confianza",
    B: "Puedo compartir ejemplos cuando tenga resultados",
    C: "Me interesa acompañar a compañeros en tareas concretas",
    D: "Ya comparto prácticas y puedo ayudar a documentarlas",
  },
} as const;
export type CampoOpcion = keyof typeof OPCIONES;

export function textoOpcion(campo: CampoOpcion, letra: string | null | undefined): string {
  if (!letra) return "—";
  return (OPCIONES[campo] as Record<string, string>)[letra] ?? letra;
}

export const CUADRANTES = [
  {
    id: "Activar proyecto",
    competencia: true,
    oportunidad: true,
    accion: "Competencia y una tarea concreta: candidatos a pilotear su caso con acompañamiento y gobierno.",
  },
  {
    id: "Movilizar talento",
    competencia: true,
    oportunidad: false,
    accion: "Saben, pero aún no tienen un caso propio: sumarlos como apoyo a casos de otras áreas.",
  },
  {
    id: "Desarrollar capacidades",
    competencia: false,
    oportunidad: true,
    accion: "Tienen una tarea que mejorar y les falta método: formación aplicada sobre su propio caso.",
  },
  {
    id: "Alfabetizar",
    competencia: false,
    oportunidad: false,
    accion: "Fundamentos, uso seguro y primeros casos guiados antes de pensar en proyectos.",
  },
] as const;
export type Cuadrante = (typeof CUADRANTES)[number]["id"];

export interface ConfigMatriz {
  umbralCompetencia: number;
  /** Letras de la pregunta 11 que cuentan como "oportunidad identificada". */
  oportunidad: string[];
}
export const MATRIZ_POR_DEFECTO: ConfigMatriz = { umbralCompetencia: 60, oportunidad: ["A", "B", "C"] };

export const SIN_CLASIFICAR = "Sin clasificar";

/** Una persona del diagnóstico inicial, tal como la usa el tablero. */
export interface Participante {
  id: number;
  origenId: number;
  correo: string;
  respondidoEn: string;
  tardio: boolean;
  gerencia: string;
  gerenciaOriginal: string;
  cargo: string | null;
  dominio: string;
  correoCoincide: boolean;
  accesoGemini: string;
  frecuencia: string;
  autonomia: string;
  infoTarea: string;
  disposicion: string;
  usos: string[];
  barreras: string[];
  intereses: string[];
  tareaReal: string | null;
  casos: Record<string, number>;
  casosTotal: number;
  ej22: { criterios: number[]; total: number };
  ej23: { criterios: number[]; total: number };
  ej24: { criterios: number[]; total: number };
  dimensiones: Record<DimensionId, number>;
  total: number;
  nivel: Nivel;
  bloqueProductividad: string;
  brechasProductividad: string[];
  bloqueDiseno: string;
  brechasDiseno: string[];
  referenteInterno: boolean;
  oportunidadIdentificada: boolean;
  /** Estado de la corrección de los ejercicios 22–24. */
  revision: EstadoRevision;
}

/** Del registro del insumo (snake_case) al modelo del tablero. */
export function desdeInsumo(
  base: { id: number; origenId: number; correo: string; respondidoEn: string; tardio: boolean },
  d: Record<string, unknown>,
): Participante {
  const g = d as Record<string, never>;
  return {
    ...base,
    gerencia: g.gerencia,
    gerenciaOriginal: g.gerencia_original,
    cargo: g.cargo ?? null,
    dominio: g.dominio,
    correoCoincide: g.correo_coincide,
    accesoGemini: g.acceso_gemini,
    frecuencia: g.frecuencia,
    autonomia: g.autonomia,
    infoTarea: g.info_tarea,
    disposicion: g.disposicion,
    usos: g.usos ?? [],
    barreras: g.barreras ?? [],
    intereses: g.intereses ?? [],
    tareaReal: g.tarea_real ?? null,
    casos: g.casos,
    casosTotal: g.casos_total,
    ej22: g.ej22,
    ej23: g.ej23,
    ej24: g.ej24,
    dimensiones: g.dimensiones,
    total: g.total,
    nivel: g.nivel,
    bloqueProductividad: g.bloque_productividad,
    brechasProductividad: g.brechas_productividad ?? [],
    bloqueDiseno: g.bloque_diseno,
    brechasDiseno: g.brechas_diseno ?? [],
    referenteInterno: g.referente_interno,
    oportunidadIdentificada: g.oportunidad_identificada,
    revision: "preliminar",
  };
}

/** Respuestas que llenan el campo sin declarar una tarea. */
const NO_TAREA = /^(prefiero no decirlo|no aplica|n\/?a|ninguna?|no s[eé]|-+)\.?$/i;

/**
 * Una tarea declarada cuenta si dice algo: más de tres caracteres y no es una
 * negativa. Con el insumo da 122, la cifra del encargo ("Prefiero no decirlo."
 * es la 123.ª respuesta no vacía).
 */
export function tieneTarea(p: Pick<Participante, "tareaReal">): boolean {
  const t = (p.tareaReal ?? "").trim();
  return t.length > 3 && !NO_TAREA.test(t);
}

// ── Revisión humana de los ejercicios 22–24 ─────────────────────────────────
//
// La línea base llegó con los ejercicios precorregidos por IA. Cuando el equipo
// evaluador revisa a una persona, sus puntajes de criterio reemplazan a los
// preliminares y todo lo que depende de ellos se recalcula con las reglas del
// instrumento: dimensiones, total, nivel, bloques y brechas. `recalcular` con
// los mismos criterios del insumo reproduce el insumo exacto (lo prueba el test).

export type EstadoRevision = "preliminar" | "revisada" | "segunda";
export const ESTADOS_REVISION: { id: EstadoRevision; nombre: string }[] = [
  { id: "preliminar", nombre: "Preliminar (IA)" },
  { id: "revisada", nombre: "Revisada" },
  { id: "segunda", nombre: "Con segunda revisión" },
];
export const VALORES_RUBRICA = [0, 2, 3, 5];
export type CriteriosEjercicios = { ej22: number[]; ej23: number[]; ej24: number[] };

export function criteriosEjerciciosValidos(c: unknown): c is CriteriosEjercicios {
  if (!c || typeof c !== "object") return false;
  const x = c as Record<string, unknown>;
  return (Object.keys(CRITERIOS_EJERCICIO) as (keyof typeof CRITERIOS_EJERCICIO)[]).every(
    (k) =>
      Array.isArray(x[k]) &&
      (x[k] as unknown[]).length === CRITERIOS_EJERCICIO[k].length &&
      (x[k] as unknown[]).every((v) => VALORES_RUBRICA.includes(v as number)),
  );
}

const sumar = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function recalcular(p: Participante, c: CriteriosEjercicios): Participante {
  const ej22 = { criterios: c.ej22, total: sumar(c.ej22) };
  const ej23 = { criterios: c.ej23, total: sumar(c.ej23) };
  const ej24 = { criterios: c.ej24, total: sumar(c.ej24) };
  const casosDe = (dim: DimensionId) => sumar(CASOS.filter((k) => k.dim === dim).map((k) => p.casos[k.p] ?? 0));
  const dimensiones: Record<DimensionId, number> = {
    instrucciones_validacion: casosDe("instrucciones_validacion") + ej22.total,
    procesos_soluciones: casosDe("procesos_soluciones") + ej23.total,
    seguridad_criterio: casosDe("seguridad_criterio"),
    asistentes: casosDe("asistentes") + ej24.total,
  };
  const total = p.casosTotal + ej22.total + ej23.total + ej24.total;

  const brechasProductividad = [
    total < 60 && "Total < 60",
    dimensiones.instrucciones_validacion < 18 && "Instrucciones y validación < 18/30",
    ej22.total < 10 && "Ejercicio 22 < 10/20",
    dimensiones.seguridad_criterio < 10 && "Seguridad < 10/15",
    !(p.casos.p15 > 0) && "Pregunta 15 incorrecta",
  ].filter(Boolean) as string[];
  const brechasDiseno = [
    ...brechasProductividad,
    ...([
      total < 75 && "Total < 75",
      dimensiones.procesos_soluciones < 28 && "Procesos y soluciones < 28/40",
      ej23.total < 15 && "Ejercicio 23 < 15/20",
      dimensiones.asistentes < 10 && "Asistentes < 10/15",
    ].filter(Boolean) as string[]),
  ];
  const estado = (b: string[]) => (b.length ? "Requiere refuerzo previo" : "Recomendado");

  return {
    ...p,
    ej22,
    ej23,
    ej24,
    dimensiones,
    total,
    nivel: nivelDe(total),
    bloqueProductividad: estado(brechasProductividad),
    brechasProductividad,
    bloqueDiseno: estado(brechasDiseno),
    brechasDiseno,
  };
}

/**
 * Dispuesto a compartir (pregunta 25, C o D) no es lo mismo que idóneo para el
 * rol de referente: el referente potencial además tiene nivel aplicado o
 * superior. `referenteInterno` del insumo es solo la disposición.
 */
export const esReferentePotencial = (p: Participante) => p.referenteInterno && p.total >= 60;

// ── Portafolio de oportunidades: clasificación editable ─────────────────────
//
// Cada tarea declarada (P26) se clasifica a mano. Todo parte "por validar":
// una tarea declarada no es un proyecto validado.

export const POR_VALIDAR = "Por validar";
export const CAMPOS_OPORTUNIDAD = [
  { id: "tipo", nombre: "Tipo de iniciativa", opciones: ["Documentos y comunicaciones", "Análisis de datos e informes", "Asistente especializado (Gem)", "Automatización o flujo", "Mejora de proceso", "Otro"] },
  { id: "impacto", nombre: "Impacto esperado", opciones: ["Alto", "Medio", "Bajo"] },
  { id: "datos", nombre: "Datos disponibles", opciones: ["Ordenados y accesibles", "Dispersos", "Requieren limpieza", "Sin acceso"] },
  { id: "factibilidad", nombre: "Factibilidad", opciones: ["Alta", "Media", "Baja"] },
  { id: "riesgo", nombre: "Riesgo", opciones: ["Bajo", "Medio", "Alto"] },
  { id: "estado", nombre: "Estado", opciones: ["Idea", "Validación", "Piloto", "Implementación"] },
] as const;
export type CampoOportunidad = (typeof CAMPOS_OPORTUNIDAD)[number]["id"];

export interface Clasificacion {
  proceso: string | null;
  tipo: string | null;
  impacto: string | null;
  datos: string | null;
  factibilidad: string | null;
  riesgo: string | null;
  responsable: string | null;
  /** null = por validar. */
  estado: string | null;
  actualizadoPor: string | null;
  actualizadoEn: string | null;
}
export const SIN_CLASIFICACION: Clasificacion = {
  proceso: null, tipo: null, impacto: null, datos: null, factibilidad: null, riesgo: null, responsable: null, estado: null,
  actualizadoPor: null, actualizadoEn: null,
};
