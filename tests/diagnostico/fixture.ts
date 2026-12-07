// Instrumento SINTÉTICO para los tests. No es el de Nelson: el repositorio es
// público y sus claves reales no se commitean (se siembran desde _insumos/).
// Replica su forma: 4 dimensiones 30/30/20/20, 10 casos de 10 puntos, 3 niveles.

import type { Instrumento, Levantamiento } from "../../lib/diagnostico/tipos";

const caso = (id: string, dimension: string, enunciado: string, clave: string) => ({
  id,
  tipo: "caso" as const,
  dimension,
  puntos: 10,
  enunciado,
  opciones: { A: `Opción A de ${id}`, B: `Opción B de ${id}`, C: `Opción C de ${id}`, D: `Opción D de ${id}` },
  clave,
  no_se: true,
});

export const BASE: Instrumento = {
  id: "sintetico",
  version: "test",
  dominio: "IA generativa",
  profundidad: "estandar",
  minutos_estimados: "10-15",
  instruccion_visible: "Resultados para [cliente].",
  dimensiones: [
    { id: "d1", nombre: "Uno", items: ["P6", "P7", "P8"], max: 30, peso: 30 },
    { id: "d2", nombre: "Dos", items: ["P9", "P10", "P11"], max: 30, peso: 30 },
    { id: "d3", nombre: "Tres", items: ["P12", "P13"], max: 20, peso: 20 },
    { id: "d4", nombre: "Cuatro", items: ["P14", "P15"], max: 20, peso: 20, alerta_independiente: true },
  ],
  niveles: [
    { nombre: "Inicial", min: 0, max: 39, ruta: "" },
    { nombre: "Aplicador", min: 40, max: 69, ruta: "" },
    { nombre: "Avanzado", min: 70, max: 100, ruta: "" },
  ],
  reglas: {},
  contexto: [
    { id: "P1", tipo: "seleccion_unica", enunciado: "Área", opciones: ["[áreas/roles]", "Otra", "Prefiero no indicar"] },
    { id: "P4", tipo: "seleccion_unica", enunciado: "Autonomía", opciones: ["No la utilizo", "Puedo diseñar soluciones reutilizables"] },
  ],
  items: [
    caso("P6", "d1", "Borrador sobre [tarea].", "B"),
    caso("P7", "d1", "Instrucción para [tarea].", "C"),
    caso("P8", "d1", "Iterar.", "A"),
    caso("P9", "d2", "Resolver [tarea recurrente].", "D"),
    caso("P10", "d2", "[herramienta] en [proceso].", "B"),
    caso("P11", "d2", "Mejorar [proceso].", "C"),
    caso("P12", "d3", "Dato para [tarea].", "A"),
    caso("P13", "d3", "Dos respuestas sobre [caso].", "D"),
    caso("P14", "d4", "Archivo con [dato sensible].", "B"),
    caso("P15", "d4", "Influye en [decisión relevante].", "C"),
  ],
};

export const LEV: Levantamiento = {
  a01: { empresa: "Empresa Ficticia", contacto: "x", iniciativa: "y", industria: "z" },
  a04: { roles: ["Ventas", "Operaciones"], cantidad: 20, grupos: "" },
  a10: { horas: 12, modalidad: "online", fechas: "", dispositivos: "", tamanoGrupo: null },
  a11: { profundidad: "estandar" },
  a12: { cierre: "2026-12-20", identificacion: "seudonimo", grupos: "", destinatarios: "Enovus" },
};

export const VALORES = {
  "[tarea]": "el informe semanal",
  "[tarea recurrente]": "la conciliación mensual",
  "[herramienta]": "El asistente de la empresa",
  "[proceso]": "el cierre de mes",
  "[caso]": "una proyección",
  "[dato sensible]": "datos de clientes",
  "[decisión relevante]": "una aprobación de crédito",
};

export const CLAVES: Record<string, string> = Object.fromEntries(BASE.items.map((i) => [i.id, i.clave]));
