// De los resultados a la propuesta: la tabla "señal del diagnóstico →
// decisión formativa" del documento de Nelson (sección 04).
//
// Las reglas son DATOS (`diag_reglas`), legibles y editables desde
// /diagnostico/reglas: texto de la señal, umbral, decisión, módulo y horas.
// Lo que vive en código es solo cómo se mide cada TIPO de señal. Así, cambiar
// un umbral o las horas de un módulo no pasa por un prompt ni por un deploy.
//
// Los umbrales y las horas por defecto son PROVISORIOS (el documento no los
// trae) y se marcan así en pantalla.

import type { Agregado } from "./agregados";
import type { Levantamiento } from "./tipos";

export type TipoSenal = "dimension_bajo" | "declarado_vs_demostrado" | "validacion_seguridad" | "dispersion" | "dominio_alto";

export interface ModuloFormativo {
  nombre: string;
  objetivos: string[];
  actividades: string[];
  horas: number;
  evidencia: string;
}

export interface Regla {
  codigo: string;
  orden: number;
  senal: string;
  tipo: TipoSenal;
  /** Umbrales de la señal. Su significado depende del tipo; ver `DESCRIPCION_PARAMETROS`. */
  parametros: Record<string, number | string>;
  decision: string;
  modulo: ModuloFormativo;
  activa: boolean;
}

export const DESCRIPCION_PARAMETROS: Record<TipoSenal, Record<string, string>> = {
  dimension_bajo: { dimension: "Dimensión que se mira", umbral: "Se enciende si el logro promedio del grupo está bajo este %" },
  declarado_vs_demostrado: { umbral: "Se enciende si este % o más del grupo declara autonomía alta y queda en el nivel más bajo" },
  validacion_seguridad: {
    umbral: "Se enciende si este % o más del grupo tiene alerta de seguridad",
    umbralCritica: "…o si el logro promedio en evaluación crítica está bajo este %",
  },
  dispersion: { umbral: "Se enciende si ningún nivel concentra este % o más del grupo" },
  dominio_alto: { umbral: "Se enciende si este % o más del grupo queda en el nivel más alto" },
};

/** Las seis filas del documento, con umbrales y horas provisorios. Es la semilla de `diag_reglas`. */
export const REGLAS_POR_DEFECTO: Regla[] = [
  {
    codigo: "R1",
    orden: 1,
    senal: "Bajo dominio en fundamentos e instrucciones",
    tipo: "dimension_bajo",
    parametros: { dimension: "comprension_instrucciones", umbral: 60 },
    decision: "Introducir conceptos, práctica de instrucciones y ejercicios guiados.",
    modulo: {
      nombre: "Fundamentos e instrucciones efectivas",
      objetivos: ["Explicar qué puede y qué no puede hacer la IA generativa", "Redactar instrucciones con objetivo, contexto, audiencia y formato", "Iterar una instrucción a partir de la brecha del resultado"],
      actividades: ["Demostración comentada", "Práctica guiada de instrucciones con tareas del área", "Ejercicio de iteración en pares"],
      horas: 4,
      evidencia: "Instrucción propia que cumple los cuatro elementos y su versión mejorada.",
    },
    activa: true,
  },
  {
    codigo: "R2",
    orden: 2,
    senal: "Brecha de aplicación a tareas",
    tipo: "dimension_bajo",
    parametros: { dimension: "aplicacion", umbral: 60 },
    decision: "Incluir laboratorios con situaciones reales del área y herramientas disponibles.",
    modulo: {
      nombre: "Laboratorio de aplicación al rol",
      objetivos: ["Delimitar qué pasos de una tarea real puede apoyar la IA", "Construir una plantilla reutilizable con variables y criterios de revisión", "Comparar tiempo y calidad contra una línea base"],
      actividades: ["Laboratorio con tareas declaradas en el levantamiento", "Construcción de plantillas por equipo", "Medición antes y después de una tarea"],
      horas: 6,
      evidencia: "Plantilla aplicada a una tarea real con su comparación contra la línea base.",
    },
    activa: true,
  },
  {
    codigo: "R3",
    orden: 3,
    senal: "Alta experiencia declarada y baja competencia demostrada",
    tipo: "declarado_vs_demostrado",
    parametros: { umbral: 15 },
    decision: "Priorizar demostración, contraste de resultados y práctica supervisada.",
    modulo: {
      nombre: "Contraste de resultados y práctica supervisada",
      objetivos: ["Reconocer errores frecuentes en resultados que parecen correctos", "Contrastar la propia práctica con un procedimiento de referencia"],
      actividades: ["Demostración de errores típicos", "Práctica supervisada con retroalimentación"],
      horas: 2,
      evidencia: "Revisión crítica de un resultado propio con los errores identificados.",
    },
    activa: true,
  },
  {
    codigo: "R4",
    orden: 4,
    senal: "Bajo criterio de validación o seguridad",
    tipo: "validacion_seguridad",
    parametros: { umbral: 25, umbralCritica: 70 },
    decision: "Incorporar refuerzo transversal obligatorio, incluso para perfiles avanzados.",
    modulo: {
      nombre: "Criterio, validación y uso seguro (transversal)",
      objetivos: ["Contrastar datos decisivos con fuentes confiables", "Usar solo datos autorizados o anonimizados", "Aplicar revisión humana con criterios definidos antes de decidir"],
      actividades: ["Casos de verificación con fuentes", "Taller de datos sensibles y políticas de la empresa", "Protocolo de revisión humana"],
      horas: 3,
      evidencia: "Checklist de validación y uso seguro aplicado a un caso del área.",
    },
    activa: true,
  },
  {
    codigo: "R5",
    orden: 5,
    senal: "Alta dispersión de niveles",
    tipo: "dispersion",
    parametros: { umbral: 60 },
    decision: "Proponer rutas, grupos diferenciados o una base común con actividades de distinta profundidad.",
    modulo: {
      nombre: "Rutas diferenciadas por nivel",
      objetivos: ["Ajustar la profundidad de las actividades al nivel de cada grupo"],
      actividades: ["Base común", "Actividades de profundización por nivel", "Tutoría entre pares"],
      horas: 2,
      evidencia: "Cada participante completa la actividad de su ruta.",
    },
    activa: true,
  },
  {
    codigo: "R6",
    orden: 6,
    senal: "Dominio alto y necesidad de diseñar soluciones",
    tipo: "dominio_alto",
    parametros: { umbral: 30 },
    decision: "Incorporar casos avanzados, mejora de procesos o prototipos, según herramientas y restricciones.",
    modulo: {
      nombre: "Diseño de soluciones y prototipos",
      objetivos: ["Diseñar una solución reutilizable para un proceso del área", "Evaluar su aporte con evidencia"],
      actividades: ["Casos avanzados", "Prototipo con las herramientas disponibles", "Presentación de resultados"],
      horas: 6,
      evidencia: "Prototipo funcional con su evaluación de aporte.",
    },
    activa: true,
  },
];

export interface Activacion {
  regla: Regla;
  encendida: boolean;
  /** La cifra que la encendió (o no), en palabras. Se muestra junto a la recomendación. */
  motivo: string;
}

const num = (v: number | string | undefined, def: number) => (typeof v === "number" ? v : Number(v ?? def) || def);

export function evaluarReglas(ag: Agregado, reglas: Regla[]): Activacion[] {
  return [...reglas]
    .filter((r) => r.activa)
    .sort((a, b) => a.orden - b.orden)
    .map((regla) => {
      const p = regla.parametros;
      switch (regla.tipo) {
        case "dimension_bajo": {
          const d = ag.dimensiones.find((x) => x.id === p.dimension);
          const u = num(p.umbral, 60);
          if (!d) return { regla, encendida: false, motivo: `La dimensión ${p.dimension} no está en este instrumento.` };
          return { regla, encendida: d.pct < u, motivo: `Logro promedio en ${d.nombre}: ${d.pct} % (umbral ${u} %).` };
        }
        case "declarado_vs_demostrado": {
          const u = num(p.umbral, 15);
          return {
            regla,
            encendida: ag.sobredeclaranPct >= u,
            motivo: `${ag.sobredeclaran.length} personas (${ag.sobredeclaranPct} %) declaran autonomía alta y quedan en el nivel más bajo (umbral ${u} %).`,
          };
        }
        case "validacion_seguridad": {
          const u = num(p.umbral, 25);
          const uc = num(p.umbralCritica, 70);
          const critica = ag.dimensiones.find((x) => x.id === "evaluacion_critica");
          const porSeg = ag.seguridad.pct >= u;
          const porCrit = critica ? critica.pct < uc : false;
          return {
            regla,
            encendida: porSeg || porCrit,
            motivo:
              `${ag.seguridad.pct} % con alerta de seguridad (umbral ${u} %)` +
              (critica ? `; evaluación crítica en ${critica.pct} % (umbral ${uc} %).` : "."),
          };
        }
        case "dispersion": {
          const u = num(p.umbral, 60);
          return {
            regla,
            encendida: ag.completos > 0 && ag.nivelMayoritarioPct < u,
            motivo: `El nivel más frecuente concentra el ${ag.nivelMayoritarioPct} % del grupo (umbral ${u} %).`,
          };
        }
        case "dominio_alto": {
          const u = num(p.umbral, 30);
          const alto = ag.niveles[ag.niveles.length - 1];
          return {
            regla,
            encendida: (alto?.pct ?? 0) >= u,
            motivo: `${alto?.pct ?? 0} % del grupo en ${alto?.nombre ?? "el nivel más alto"} (umbral ${u} %).`,
          };
        }
      }
    });
}

export interface Propuesta {
  modulos: (ModuloFormativo & { codigo: string; motivo: string })[];
  horasRecomendadas: number;
  horasDisponibles: number | null;
  /** Recomendadas − disponibles. Positivo = faltan horas. */
  diferencia: number | null;
  rutas: { nivel: string; n: number }[] | null;
  notas: string[];
}

export function proponer(ag: Agregado, activaciones: Activacion[], lev: Levantamiento): Propuesta {
  const encendidas = activaciones.filter((a) => a.encendida);
  const modulos = encendidas.map((a) => ({ ...a.regla.modulo, codigo: a.regla.codigo, motivo: a.motivo }));
  const horasRecomendadas = modulos.reduce((s, m) => s + m.horas, 0);
  const horasDisponibles = lev.a10?.horas ?? null;
  const notas: string[] = [];

  const seguridad = encendidas.some((a) => a.regla.tipo === "validacion_seguridad");
  const avanzado = encendidas.some((a) => a.regla.tipo === "dominio_alto");
  if (seguridad && avanzado) {
    notas.push("Hay brecha de seguridad y a la vez perfiles avanzados: el refuerzo transversal va antes del módulo avanzado.");
  }
  if (!encendidas.length) notas.push("Ninguna señal superó su umbral: la propuesta queda abierta al criterio de Enovus.");
  if (!ag.suficiente && ag.avisoCobertura) notas.push(`Cobertura insuficiente. ${ag.avisoCobertura}`);
  if (horasDisponibles !== null && horasRecomendadas > horasDisponibles) {
    notas.push(`Las horas recomendadas (${horasRecomendadas} h) superan las disponibles (${horasDisponibles} h): priorizar o ampliar el programa.`);
  }
  if (!lev.a06) notas.push("El cliente no informó herramientas: los laboratorios deben confirmarse antes de comprometerse.");

  const dispersion = encendidas.some((a) => a.regla.tipo === "dispersion");
  return {
    modulos,
    horasRecomendadas,
    horasDisponibles,
    diferencia: horasDisponibles === null ? null : horasRecomendadas - horasDisponibles,
    rutas: dispersion ? ag.niveles.map((n) => ({ nivel: n.nombre, n: n.n })) : null,
    notas,
  };
}
