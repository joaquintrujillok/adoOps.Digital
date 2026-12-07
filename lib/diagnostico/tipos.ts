// Tipos del motor de diagnóstico (diag_).
//
// Un instrumento es un DATO, no código: dimensiones, ítems, claves, pesos,
// niveles y rúbricas viven en `diag_instrumentos.definicion` (jsonb). Este
// archivo solo describe su forma. El contenido real —con sus claves— nunca se
// commitea: el repositorio es público. Se siembra en la base desde `_insumos/`.
//
// Puro: sin base ni servidor. Lo importan el motor, las pantallas y los tests.

/** Letra de una alternativa tal como está en la plantilla (A, B, C, D). */
export type Letra = string;

/** "No sé": vale 0 y cuenta como respondida. */
export const NO_SE = "NS";

export interface Dimension {
  id: string;
  nombre: string;
  /** Ítems de la versión estándar que la componen. */
  items: string[];
  /** Puntos máximos de la dimensión en la plantilla (suma de sus ítems). */
  max: number;
  /**
   * Peso de la dimensión en el total. Se guarda aparte de `max` a propósito:
   * en la versión estándar de Nelson coinciden (30/30/20/20), pero en Colún no
   * (máximos 30/40/15/15) y en una versión profunda dejarían de coincidir.
   */
  peso: number;
  /** La dimensión se informa también como alerta propia (seguridad). */
  alerta_independiente?: boolean;
}

export interface Nivel {
  nombre: string;
  min: number;
  max: number;
  ruta: string;
}

export interface PreguntaContexto {
  id: string;
  tipo: "seleccion_unica" | "seleccion_multiple";
  enunciado: string;
  opciones: string[];
  /** Selección múltiple: tope de opciones. */
  max?: number;
  /** Opción que, si se marca, no admite otras ("Ninguna"). */
  excluyente?: string;
  nota?: string;
}

export interface ItemCaso {
  id: string;
  tipo: "caso";
  dimension: string;
  puntos: number;
  enunciado: string;
  opciones: Record<Letra, string>;
  clave: Letra;
  no_se: boolean;
}

export interface ModuloProfundo {
  id: string;
  tipo: "ejercicio";
  opcional: boolean;
  max: number;
  consigna: string;
  criterios: string[];
  escala: Record<string, string>;
  nota?: string;
}

export interface Instrumento {
  id: string;
  version: string;
  dominio: string;
  profundidad: string;
  minutos_estimados: string;
  nota?: string;
  instruccion_visible: string;
  dimensiones: Dimension[];
  niveles: Nivel[];
  reglas: Record<string, unknown>;
  contexto: PreguntaContexto[];
  items: ItemCaso[];
  modulo_profundo?: ModuloProfundo;
}

// ─── Levantamiento comercial (Anexo A) ───────────────────────────────────────

export type Profundidad = "breve" | "estandar" | "profunda";
export type Identificacion = "correo" | "seudonimo";

export interface Levantamiento {
  a01?: { empresa: string; contacto: string; iniciativa: string; industria: string };
  a02?: { objetivo: string; resultados: string[] };
  a03?: { tematica: string };
  a04?: { roles: string[]; cantidad: number | null; grupos: string };
  /** `null` = "no definido" explícito. */
  a05?: { tareas: string[] } | null;
  a06?: { herramientas: string[]; accesos: string } | null;
  a07?: { experiencia: string } | null;
  a08?: { competencias: string[]; otra: string };
  a09?: { riesgos: string[]; detalle: string } | null;
  a10?: { horas: number | null; modalidad: string; fechas: string; dispositivos: string; tamanoGrupo: number | null };
  a11?: { profundidad: Profundidad };
  a12?: { cierre: string; identificacion: Identificacion; grupos: string; destinatarios: string };
}

// ─── Adaptación y versión publicada ──────────────────────────────────────────

/**
 * Lo único que la capa adaptable puede tocar: el valor de cada campo entre
 * corchetes, el enunciado contextualizado de un ítem y las listas de opciones
 * de contexto. Ni claves, ni pesos, ni dimensiones, ni alternativas de casos.
 */
export interface Adaptacion {
  /** "[tarea]" → "el informe semanal de ventas". */
  valores: Record<string, string>;
  /** Enunciado contextualizado por ítem (casos). Vacío = se usa la plantilla con los valores. */
  enunciados: Record<string, string>;
  /** Opciones de contexto que vienen del levantamiento (P1 roles, P3 herramientas, P5 prioridades). */
  opcionesContexto: Record<string, string[]>;
  /** Quién propuso cada enunciado: la IA, el vendedor o la plantilla. */
  origen: Record<string, "plantilla" | "ia" | "vendedor">;
}

/** Copia inmutable de lo que se publicó. Las respuestas apuntan a esto. */
export interface InstrumentoPublicado {
  base: { id: string; version: string };
  profundidad: Profundidad;
  instruccion: string;
  finalidad: string;
  identificacion: Identificacion;
  dimensiones: Dimension[];
  niveles: Nivel[];
  contexto: PreguntaContexto[];
  items: ItemCaso[];
  ejercicio?: ModuloProfundo & { consigna_adaptada: string };
}

/** Lo que llega al navegador del participante: sin claves, sin puntos, sin dimensiones. */
export interface ItemPublico {
  id: string;
  enunciado: string;
  /** En el orden en que se le muestran a esta persona. */
  opciones: { letra: Letra; texto: string }[];
  no_se: boolean;
}

export interface InstrumentoParticipante {
  instruccion: string;
  finalidad: string;
  identificacion: Identificacion;
  contexto: PreguntaContexto[];
  items: ItemPublico[];
  ejercicio?: { id: string; consigna: string };
}

// ─── Respuestas y resultados ─────────────────────────────────────────────────

/** Selección única: string. Múltiple: string[]. Casos: letra o "NS". Ejercicio: texto. */
export type Respuestas = Record<string, string | string[]>;

export interface ResultadoDimension {
  id: string;
  nombre: string;
  obtenido: number;
  maximo: number;
  /** 100 × obtenido / máximo aplicable. */
  pct: number;
  peso: number;
}

export interface Resultado {
  completo: boolean;
  /** Ítems obligatorios sin responder. "No sé" NO cuenta como faltante. */
  faltantes: string[];
  dimensiones: ResultadoDimension[];
  /** Suma ponderada de dimensiones (0–100). `null` si está incompleto. */
  total: number | null;
  nivel: string | null;
  /** Dimensiones con alerta independiente bajo el umbral. */
  alertas: string[];
}
