// Umbrales del motor que NO vienen del documento de Nelson.
//
// Nelson definió el puntaje, los niveles y la tabla "señal → decisión", pero no
// los cortes que deciden cuándo una señal está encendida, ni cuándo una
// cobertura alcanza para concluir. Estos son PROVISORIOS para la demo de
// Enovus (07-12-2026), están en un solo lugar a propósito y se muestran en
// pantalla junto a lo que deciden. Los umbrales de cada regla formativa viven
// en `diag_reglas` y se editan desde /diagnostico/reglas; estos son los
// transversales.

export const UMBRALES = {
  /**
   * Alerta de seguridad individual: logro en la dimensión con
   * `alerta_independiente` por debajo de este porcentaje. Con dos ítems de 10
   * puntos, 75 significa "al menos una respuesta incorrecta o No sé".
   */
  alertaSeguridadPct: 75,
  /** Cobertura mínima (respuestas válidas / invitados) para concluir sin aviso. */
  coberturaMinima: 0.6,
  /** Y un mínimo absoluto: con menos de esto no se concluye aunque la cobertura sea 100 %. */
  respuestasMinimas: 8,
  /** Segmentar por área o rol solo si el grupo tiene al menos esta cantidad de personas. */
  grupoMinimoSegmento: 5,
  /** La clave es "notoriamente más larga" si supera en esta proporción al promedio de los distractores. */
  largoClaveMaximo: 1.25,
} as const;

/**
 * Autonomía declarada (P4) en escala ordinal. "No la utilizo" es 0: va al
 * final de la lista en el instrumento, pero es el nivel más bajo.
 */
export const AUTONOMIA_ORDINAL: Record<string, number> = {
  "No la utilizo": 0,
  "Necesito apoyo desde el inicio": 1,
  "Puedo hacer tareas simples": 2,
  "Puedo adaptar instrucciones y revisar resultados": 3,
  "Puedo diseñar soluciones reutilizables": 4,
};

/** Desde este valor de P4 se considera que la persona declara autonomía alta. */
export const AUTONOMIA_ALTA = 3;
