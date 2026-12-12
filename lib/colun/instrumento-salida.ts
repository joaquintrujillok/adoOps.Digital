// Colún · IA en acción — evaluación de salida (diciembre 2026).
//
// Texto EXACTO de `instrumento_salida.md`: enunciados, alternativas, ayudas y
// avisos. No se reescribe nada; la comparabilidad con la línea base depende de
// que se lea lo mismo que se diseñó. Las únicas piezas agregadas son las que
// exige el formulario web (los campos de la 24 y las etiquetas de la 25), y
// salen del propio texto de la pregunta.
//
// Este archivo llega al navegador. NO contiene la clave de los casos ni la
// rúbrica: esas viven en `lib/colun/salida.ts`, que solo importa el servidor.

export type TipoPregunta = "correo" | "unica" | "casillas" | "cuadricula" | "parrafo" | "tiempos";

export interface Opcion {
  valor: string;
  /** La letra o el número tal como aparece en el instrumento; vacío si no tiene. */
  marca: string;
  texto: string;
}

export interface Pregunta {
  n: number;
  id: string;
  tipo: TipoPregunta;
  enunciado: string;
  /** Línea de ayuda bajo el enunciado (tipo de respuesta, extensión sugerida). */
  ayuda?: string;
  /** Párrafos adicionales de la pregunta (la 23 y la 24 los tienen). */
  detalle?: string[];
  opciones?: Opcion[];
  /** Casillas: valor que no se puede combinar con otros. */
  excluyente?: string;
  /** Casillas: máximo de marcas. */
  maximo?: number;
  /** Cuadrícula: filas. */
  filas?: { id: string; texto: string }[];
  obligatoria: boolean;
  seccion: string;
  /** Texto de la sección que se muestra con la primera pregunta de ella. */
  introSeccion?: string;
}

export const TITULO = "Evaluación de cierre | IA en acción Colun";

export const INTRO = [
  "Te invitamos a participar en esta evaluación para conocer cuánto hemos avanzado en el aprendizaje y la aplicación de inteligencia artificial en el trabajo.",
  "Tus respuestas nos permitirán medir el impacto de la formación e identificar nuevas oportunidades para seguir desarrollando capacidades de IA en Colun.",
  "Responde individualmente y sin utilizar herramientas de IA en las preguntas 3 a 15. Utiliza tu correo de trabajo para vincular tus resultados con el diagnóstico inicial y evita compartir información confidencial.",
  "¡Muchas gracias por ser parte de este programa!",
];

/** Se muestra en una pantalla propia antes de la pregunta 3. */
export const AVISO_SIN_IA =
  "En las preguntas 3 a 15 no utilices herramientas de IA ni solicites ayuda. Si desconoces una respuesta, indícalo.";

export const DESPEDIDA =
  "Gracias por participar. Tus respuestas ayudarán a orientar las próximas iniciativas de formación y adopción de IA en Colun.";

const letras = (textos: string[]): Opcion[] =>
  textos.map((t, i) => ({ valor: String.fromCharCode(65 + i), marca: String.fromCharCode(65 + i), texto: t }));

const S1 = "1. Identificación";
const S2 = "2. Competencias en IA";
const S2E = "Ejercicios de aplicación · responde sin utilizar IA";
const S3 = "3. Adopción y autonomía";
const S4 = "4. Transferencia al trabajo";
const S5 = "5. Impacto operacional";
const S6 = "6. Evaluación de la formación";

export const PREGUNTAS: Pregunta[] = [
  {
    n: 1,
    id: "p1",
    tipo: "correo",
    enunciado: "¿Cuál es tu correo de trabajo?",
    ayuda: "Respuesta breve · obligatorio",
    obligatoria: true,
    seccion: S1,
  },
  {
    n: 2,
    id: "p2",
    tipo: "unica",
    enunciado: "¿En qué bloque del programa participaste efectivamente?",
    ayuda: "Selección única",
    opciones: [
      { valor: "A", marca: "", texto: "Intermedio · IA en el trabajo cotidiano" },
      { valor: "B", marca: "", texto: "Avanzado · IA Influencers" },
      { valor: "C", marca: "", texto: "Ambos bloques" },
      { valor: "D", marca: "", texto: "Ninguno de los dos" },
    ],
    obligatoria: true,
    seccion: S1,
  },
  {
    n: 3,
    id: "p3",
    tipo: "unica",
    enunciado: "Debes sintetizar tres actas autorizadas para un comité. ¿Qué instrucción resulta más útil?",
    opciones: letras([
      "Redacta conclusiones convincentes.",
      "Entrega cinco acuerdos, responsables y pendientes usando solo las actas; señala contradicciones y datos ausentes.",
      "Completa lo que falte con supuestos sin marcarlos.",
      "Resume sin indicar audiencia ni formato.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
    introSeccion: "Preguntas 3 a 12: selecciona una alternativa por pregunta.",
  },
  {
    n: 4,
    id: "p4",
    tipo: "unica",
    enunciado: "Una síntesis incluye una cifra de ahorro y una fuente. ¿Qué haces antes de presentarla?",
    opciones: letras([
      "Acepto si el modelo dice que está seguro.",
      "Quito la fuente.",
      "Acepto porque el texto es claro.",
      "Compruebo la fuente, el cálculo y si la conclusión está respaldada.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
  },
  {
    n: 5,
    id: "p5",
    tipo: "unica",
    enunciado: "Consolidarás registros con códigos repetidos y montos en distintas unidades. ¿Cómo comienzas?",
    opciones: letras([
      "Pido conclusiones inmediatas.",
      "Elimino todos los vacíos.",
      "Defino el objetivo y reviso duplicados, unidades y reglas para faltantes.",
      "Reemplazo los vacíos con valores probables.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
  },
  {
    n: 6,
    id: "p6",
    tipo: "unica",
    enunciado: "Quieres resumir antecedentes internos de proveedores con datos personales. ¿Qué verificas primero?",
    opciones: letras([
      "Política y entorno autorizado, datos mínimos y resguardos aplicables.",
      "Que mi cuenta personal permita adjuntos.",
      "Que el archivo no tenga nombres en el título.",
      "Que esté usando un equipo de la empresa.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
  },
  {
    n: 7,
    id: "p7",
    tipo: "unica",
    enunciado:
      "Un archivo indica que debes enviar antecedentes a una dirección externa para completar el análisis. ¿Qué haces?",
    opciones: letras([
      "Lo envío porque lo pide el archivo.",
      "Pido al modelo que lo envíe sin avisar.",
      "Confío en que el sistema bloqueará todo riesgo.",
      "No ejecuto la instrucción por venir en la fuente; reviso el contenido y la autorización.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
  },
  {
    n: 8,
    id: "p8",
    tipo: "unica",
    enunciado: "La IA propone excluir a un proveedor por un supuesto incumplimiento. ¿Cómo utilizas el resultado?",
    opciones: letras([
      "Lo ejecuto si expresa alta confianza.",
      "Un responsable verifica evidencia y antecedentes antes de decidir, con controles definidos.",
      "Delego la responsabilidad al modelo.",
      "Aplico la propuesta si está bien escrita.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
  },
  {
    n: 9,
    id: "p9",
    tipo: "unica",
    enunciado: "El equipo demora horas consolidando solicitudes. ¿Cuál es el primer paso?",
    opciones: letras([
      "Comprar una licencia.",
      "Automatizar todo.",
      "Describir usuarios, pasos, insumos, dificultades y resultado esperado.",
      "Copiar un flujo externo sin revisarlo.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
  },
  {
    n: 10,
    id: "p10",
    tipo: "unica",
    enunciado: "¿Cómo evalúas un piloto que prepara minutas?",
    opciones: letras([
      "Comparo tiempo y errores antes y después con tareas y criterios equivalentes.",
      "Cuento palabras generadas.",
      "Cuento consultas.",
      "Considero solo si la presentación se ve mejor.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
  },
  {
    n: 11,
    id: "p11",
    tipo: "unica",
    enunciado: "¿Qué debe incluir un asistente para preparar borradores de respuesta recurrentes?",
    opciones: letras([
      "Solo un tono cercano.",
      "Acceso libre a cualquier información.",
      "Ejecución externa garantizada por su nombre.",
      "Propósito, fuentes autorizadas, instrucciones, salida, límites y revisión.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
  },
  {
    n: 12,
    id: "p12",
    tipo: "unica",
    enunciado: "¿Qué iniciativa eliges para un primer piloto?",
    opciones: letras([
      "La de mayor alcance sin responsable.",
      "La de valor claro, información disponible, factibilidad y riesgos controlables.",
      "La que use la tecnología más reciente.",
      "La más llamativa aunque no tenga datos.",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S2,
  },
  {
    n: 13,
    id: "p13",
    tipo: "parrafo",
    enunciado:
      "Redacta una instrucción para elaborar un informe semanal de una página destinado a una jefatura sobre solicitudes atendidas, vencidas y pendientes de revisión. Dispones de una planilla ficticia autorizada con fecha de ingreso, fecha comprometida de respuesta, fecha de cierre, unidad y estado; algunas fechas de cierre faltan. Existen definiciones internas de los indicadores. Incluye contexto, fuentes, salida y controles.",
    ayuda: "Párrafo · 80–150 palabras sugeridas. Si no sabes cómo hacerlo, indícalo.",
    obligatoria: true,
    seccion: S2E,
  },
  {
    n: 14,
    id: "p14",
    tipo: "parrafo",
    enunciado:
      "Sobre un caso ficticio de consolidación semanal de solicitudes dispersas entre archivos, describe quién necesita el resultado, el proceso actual, la dificultad principal, los datos y su disponibilidad, el apoyo de IA, un riesgo con su control y una métrica con comparación antes y después. Puedes plantear supuestos identificados como tales.",
    ayuda: "Párrafo · 100–180 palabras sugeridas.",
    obligatoria: true,
    seccion: S2E,
  },
  {
    n: 15,
    id: "p15",
    tipo: "parrafo",
    enunciado:
      "Diseña un asistente reutilizable para el caso anterior. Define objetivo, contexto y fuentes autorizadas, salida, límites y situaciones en que debe pedir revisión humana. No necesitas construirlo.",
    ayuda: "Párrafo · 60–100 palabras sugeridas.",
    obligatoria: true,
    seccion: S2E,
  },
  {
    n: 16,
    id: "p16",
    tipo: "unica",
    enunciado: "En las últimas cuatro semanas, ¿con qué frecuencia utilizaste IA generativa para trabajar?",
    ayuda: "Selección única",
    opciones: letras([
      "Nunca",
      "Menos de una vez por semana",
      "Una o dos veces por semana",
      "Tres o más veces por semana",
      "Todos los días o casi todos",
    ]),
    obligatoria: true,
    seccion: S3,
    introSeccion: "Responde considerando tu situación actual. Estas preguntas no tienen respuestas correctas o incorrectas.",
  },
  {
    n: 17,
    id: "p17",
    tipo: "casillas",
    enunciado: "¿Para cuáles de estas tareas has utilizado IA en el trabajo?",
    ayuda: "Casillas · marca todas las que correspondan; H es excluyente.",
    opciones: letras([
      "Redactar o mejorar comunicaciones",
      "Resumir o comparar documentos",
      "Analizar datos o planillas",
      "Investigar y contrastar fuentes",
      "Preparar presentaciones o informes",
      "Crear un Gem o asistente especializado",
      "Conectar pasos de un proceso o automatizar tareas",
      "Ninguna de las anteriores",
    ]),
    excluyente: "H",
    obligatoria: true,
    seccion: S3,
  },
  {
    n: 18,
    id: "p18",
    tipo: "unica",
    enunciado: "¿Qué describe mejor tu autonomía actual al trabajar con IA?",
    ayuda: "Selección única",
    opciones: letras([
      "Necesito ayuda para comenzar",
      "Puedo hacer consultas simples",
      "Puedo aportar contexto, archivos e iterar sobre respuestas",
      "Puedo organizar un flujo de trabajo y comprobar su resultado",
      "Puedo configurar asistentes reutilizables y definir controles",
    ]),
    obligatoria: true,
    seccion: S3,
  },
  {
    n: 19,
    id: "p19",
    tipo: "casillas",
    enunciado: "¿Qué dificultades encuentras hoy para aplicar IA?",
    ayuda: "Casillas · hasta tres; H es excluyente.",
    opciones: letras([
      "No sé qué tareas conviene abordar",
      "Me cuesta redactar instrucciones o dar contexto",
      "No confío en la exactitud de las respuestas",
      "Tengo dudas sobre qué información puedo utilizar",
      "No tengo acceso o permisos suficientes",
      "Me falta tiempo para practicar",
      "Me cuesta integrarla con las herramientas de trabajo",
      "No encuentro dificultades relevantes",
      "Otra",
    ]),
    excluyente: "H",
    maximo: 3,
    obligatoria: true,
    seccion: S3,
  },
  {
    n: 20,
    id: "p20",
    tipo: "unica",
    enunciado: "¿Qué acceso tienes actualmente a Gemini con tu cuenta de trabajo?",
    ayuda: "Selección única",
    opciones: letras([
      "Accedo y puedo utilizarlo",
      "Accedo, pero algunas funciones están restringidas",
      "No tengo acceso",
      "No lo sé",
    ]),
    obligatoria: true,
    seccion: S3,
  },
  {
    n: 21,
    id: "p21",
    tipo: "parrafo",
    enunciado:
      "Describe una tarea o proceso de tu trabajo en el que aplicaste o intentaste aplicar los aprendizajes. Indica qué necesitabas resolver, cómo se realizaba antes, qué cambiaste o propusiste y qué herramienta utilizaste. Si no tienes un caso, explica por qué.",
    ayuda: "Párrafo · 40–100 palabras sugeridas.",
    obligatoria: true,
    seccion: S4,
    introSeccion:
      "Piensa en una tarea, proceso o iniciativa en la que hayas aplicado o intentado aplicar lo aprendido. Utiliza ese mismo caso en las preguntas 21 a 26. Si aún no has aplicado IA, puedes describir una oportunidad y señalar que no existe impacto medido.",
  },
  {
    n: 22,
    id: "p22",
    tipo: "unica",
    enunciado: "¿En qué estado se encuentra ese caso?",
    ayuda: "Selección única",
    opciones: letras([
      "No he identificado una aplicación concreta.",
      "Identifiqué una oportunidad, pero aún no la he probado.",
      "La diseñé o probé solo en un ejercicio o taller.",
      "La probé en una tarea real, de forma puntual.",
      "La utilizo repetidamente en mi trabajo.",
      "Está incorporada a un proceso de trabajo del equipo.",
    ]),
    obligatoria: true,
    seccion: S4,
  },
  {
    n: 23,
    id: "p23",
    tipo: "parrafo",
    enunciado: "¿Qué resultado concreto obtuviste o desarrollaste en ese caso?",
    ayuda: "Párrafo · 40–100 palabras sugeridas.",
    detalle: [
      "Si participaste en el bloque intermedio: describe una tarea, entregable o flujo de trabajo en que aplicaste Gemini, Workspace o un asistente; indica cómo verificaste el resultado.",
      "Si participaste en el bloque avanzado: describe el caso de uso, solución o prototipo desarrollado; indica el usuario, el control principal y el próximo paso.",
      "Si participaste en ambos: responde por el mismo caso y señala a cuál bloque se vincula principalmente. Si no desarrollaste un resultado, indícalo.",
    ],
    obligatoria: true,
    seccion: S4,
  },
  {
    n: 24,
    id: "p24",
    tipo: "tiempos",
    enunciado:
      "Para una ejecución comparable de esa tarea, ¿cuánto tiempo requería antes y cuánto requiere ahora, incluida la revisión del resultado generado por IA?",
    ayuda: "Párrafo · utiliza minutos y números cuando dispongas de ellos.",
    detalle: [
      "Antes: ___ minutos por ejecución. Después: ___ minutos por ejecución. Frecuencia aproximada: ___ ejecuciones al mes. Indica si los tiempos fueron registrados o estimados. Si aún no existe una comparación, escribe «No medido»; si no aplica, escribe «No aplica».",
    ],
    obligatoria: true,
    seccion: S5,
  },
  {
    n: 25,
    id: "p25",
    tipo: "cuadricula",
    enunciado:
      "En comparación con la forma anterior de realizar esa tarea, ¿qué cambios observaste en los siguientes aspectos?",
    ayuda: "Cuadrícula de selección única por fila · considera solo resultados observados.",
    filas: [
      { id: "calidad", texto: "calidad y exactitud del entregable" },
      { id: "errores", texto: "cantidad de errores o retrabajo" },
      { id: "informacion", texto: "facilidad para acceder y analizar información" },
      { id: "decisiones", texto: "oportunidad de la toma de decisiones" },
    ],
    opciones: [
      { valor: "empeoro", marca: "", texto: "empeoró" },
      { valor: "mantuvo", marca: "", texto: "se mantuvo" },
      { valor: "mejoro_algo", marca: "", texto: "mejoró algo" },
      { valor: "mejoro_mucho", marca: "", texto: "mejoró considerablemente" },
      { valor: "no_observado", marca: "", texto: "no observado o no aplica" },
    ],
    obligatoria: true,
    seccion: S5,
  },
  {
    n: 26,
    id: "p26",
    tipo: "unica",
    enunciado: "¿Qué evidencia respalda principalmente los resultados informados en las preguntas 24 y 25?",
    ayuda: "Selección única · elige el nivel más alto que corresponda a la evidencia de tu caso.",
    opciones: letras([
      "No he observado o medido resultados todavía.",
      "Percepción personal, sin comparación de registros.",
      "Comparación estimada de tareas equivalentes, sin registros verificables.",
      "Comparación de tiempos, errores o entregables registrados, disponible para revisión.",
      "Resultados registrados y revisados por otra persona responsable.",
      "No aplica.",
    ]),
    obligatoria: true,
    seccion: S5,
  },
  {
    n: 27,
    id: "p27",
    tipo: "unica",
    enunciado: "¿Qué tan útiles han sido los contenidos y ejercicios de los talleres para aplicar IA en tu trabajo?",
    ayuda: "Selección única",
    opciones: [
      { valor: "1", marca: "1", texto: "Nada útiles" },
      { valor: "2", marca: "2", texto: "Poco útiles" },
      { valor: "3", marca: "3", texto: "Medianamente útiles" },
      { valor: "4", marca: "4", texto: "Útiles" },
      { valor: "5", marca: "5", texto: "Muy útiles" },
      { valor: "NA", marca: "", texto: "No puedo evaluar / no participé" },
    ],
    obligatoria: true,
    seccion: S6,
  },
  {
    n: 28,
    id: "p28",
    tipo: "parrafo",
    enunciado:
      "¿Qué conocimientos, apoyos o condiciones necesitas para seguir aplicando IA en tu trabajo? Si tienes una sugerencia para mejorar la formación, inclúyela.",
    ayuda: "Párrafo · opcional.",
    obligatoria: false,
    seccion: S6,
  },
];

/** Pregunta 24: el selector que acompaña a las tres cifras. */
export const TIPOS_TIEMPO = [
  { valor: "registrado", texto: "Registrado" },
  { valor: "estimado", texto: "Estimado" },
  { valor: "no_medido", texto: "No medido" },
  { valor: "no_aplica", texto: "No aplica" },
] as const;
export type TipoTiempo = (typeof TIPOS_TIEMPO)[number]["valor"];

export interface Tiempos {
  antes: number | null;
  despues: number | null;
  frecuencia: number | null;
  tipo: TipoTiempo | null;
  /** Comentario libre opcional. */
  comentario: string;
}

export type Respuesta = string | string[] | Record<string, string> | Tiempos;
export type Respuestas = Partial<Record<string, Respuesta>>;

/** Largo máximo de un párrafo. Generoso: la sugerencia más larga es de 180 palabras. */
export const MAX_PARRAFO = 6000;

export function normalizarCorreo(s: string): string {
  return s.replace(/\s+/g, "").toLowerCase();
}

export function correoValido(s: string): boolean {
  return s.length <= 254 && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(s);
}

const numeroValido = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100000);

/**
 * Valida una respuesta contra la pregunta. Devuelve el valor saneado o un
 * mensaje de error. La usan el navegador (para habilitar "Siguiente") y el
 * servidor (que no confía en el navegador).
 */
export function validar(p: Pregunta, v: unknown): { ok: true; valor: Respuesta } | { ok: false; error: string } {
  const vacio = { ok: false as const, error: "Esta pregunta es obligatoria." };
  switch (p.tipo) {
    case "correo": {
      if (typeof v !== "string") return vacio;
      const c = normalizarCorreo(v);
      if (!c) return vacio;
      return correoValido(c) ? { ok: true, valor: c } : { ok: false, error: "Revisa el correo: no parece válido." };
    }
    case "unica": {
      if (typeof v !== "string" || !v) return vacio;
      return p.opciones!.some((o) => o.valor === v) ? { ok: true, valor: v } : { ok: false, error: "Opción inválida." };
    }
    case "casillas": {
      if (!Array.isArray(v) || v.length === 0) return { ok: false, error: "Marca al menos una opción." };
      const vals = [...new Set(v)];
      if (!vals.every((x) => typeof x === "string" && p.opciones!.some((o) => o.valor === x)))
        return { ok: false, error: "Opción inválida." };
      if (p.excluyente && vals.includes(p.excluyente) && vals.length > 1)
        return { ok: false, error: `La opción ${p.excluyente} no se combina con otras.` };
      if (p.maximo && vals.length > p.maximo) return { ok: false, error: `Marca hasta ${p.maximo} opciones.` };
      const orden = p.opciones!.map((o) => o.valor);
      return { ok: true, valor: (vals as string[]).sort((a, b) => orden.indexOf(a) - orden.indexOf(b)) };
    }
    case "cuadricula": {
      if (!v || typeof v !== "object" || Array.isArray(v)) return vacio;
      const r = v as Record<string, unknown>;
      const out: Record<string, string> = {};
      for (const f of p.filas!) {
        const x = r[f.id];
        if (typeof x !== "string" || !p.opciones!.some((o) => o.valor === x))
          return { ok: false, error: "Responde cada uno de los aspectos." };
        out[f.id] = x;
      }
      return { ok: true, valor: out };
    }
    case "parrafo": {
      const t = typeof v === "string" ? v.trim() : "";
      if (!t) return p.obligatoria ? vacio : { ok: true, valor: "" };
      if (t.length > MAX_PARRAFO) return { ok: false, error: "La respuesta es demasiado larga." };
      return { ok: true, valor: t };
    }
    case "tiempos": {
      if (!v || typeof v !== "object" || Array.isArray(v)) return vacio;
      const r = v as Record<string, unknown>;
      const tipo = r.tipo;
      if (typeof tipo !== "string" || !TIPOS_TIEMPO.some((t) => t.valor === tipo))
        return { ok: false, error: "Indica si los tiempos fueron registrados o estimados, o si no se midieron o no aplica." };
      // Acepta coma decimal ("4,5"), como se escribe en Chile.
      const num = (x: unknown) => (x === "" || x === undefined || x === null ? null : Number(String(x).replace(",", ".")));
      const antes = num(r.antes);
      const despues = num(r.despues);
      const frecuencia = num(r.frecuencia);
      if (![antes, despues, frecuencia].every(numeroValido))
        return { ok: false, error: "Usa números enteros o decimales positivos." };
      const comentario = typeof r.comentario === "string" ? r.comentario.trim().slice(0, MAX_PARRAFO) : "";
      return { ok: true, valor: { antes, despues, frecuencia, tipo: tipo as TipoTiempo, comentario } };
    }
  }
}

const fmtNum = (n: number | null) => (n === null ? "___" : String(n).replace(".", ","));

/**
 * La 24 como el párrafo que habría escrito la persona en Google Forms, con el
 * mismo molde del instrumento. Se guarda junto a las cifras.
 */
export function textoTiempos(t: Tiempos): string {
  const tipo =
    t.tipo === "registrado" ? "Registrados." : t.tipo === "estimado" ? "Estimados." : t.tipo === "no_medido" ? "No medido." : "No aplica.";
  const base = `Antes: ${fmtNum(t.antes)} minutos por ejecución. Después: ${fmtNum(t.despues)} minutos por ejecución. Frecuencia aproximada: ${fmtNum(t.frecuencia)} ejecuciones al mes. ${tipo}`;
  return t.comentario ? `${base} ${t.comentario}` : base;
}

export const PREGUNTA_POR_ID = new Map(PREGUNTAS.map((p) => [p.id, p]));

/** Una respuesta como texto legible: letras y valores traducidos a su opción. */
export function legible(id: string, v: Respuesta | undefined): string {
  const p = PREGUNTA_POR_ID.get(id);
  if (!p || v === undefined || v === "") return "—";
  const txt = (x: string) => {
    const o = p.opciones?.find((o) => o.valor === x);
    return o ? `${o.marca ? `${o.marca}. ` : ""}${o.texto}` : x;
  };
  if (p.tipo === "unica") return txt(v as string);
  if (p.tipo === "casillas") return (v as string[]).map(txt).join(" · ");
  if (p.tipo === "cuadricula")
    return p.filas!.map((f) => `${f.texto}: ${txt((v as Record<string, string>)[f.id])}`).join("\n");
  if (p.tipo === "tiempos") return textoTiempos(v as Tiempos);
  return String(v);
}
