// Colún · escritor mínimo de Excel (.xlsx): hojas de texto y números, con la
// primera fila en negrita, fija y con filtro. Un .xlsx es un zip de XML; para
// esto no hace falta una librería de planillas completa.
//
// Todo texto va como cadena en línea, nunca como fórmula: una respuesta que
// empiece con "=" se ve tal cual y no se ejecuta.

import { strToU8, zipSync } from "fflate";

export type Celda = string | number | null | undefined;
export interface Hoja {
  nombre: string;
  /** La primera fila es el encabezado. */
  filas: Celda[][];
  /** Ancho por columna en caracteres; sin valor, 14. */
  anchos?: number[];
}

/** Escapa XML y quita los caracteres de control que Excel rechaza. */
const xml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** 0 → A, 25 → Z, 26 → AA. */
export function columna(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function hojaXml(h: Hoja): string {
  const nCol = Math.max(1, ...h.filas.map((f) => f.length));
  const cols = Array.from({ length: nCol }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${h.anchos?.[i] ?? 14}" customWidth="1"/>`).join("");
  const filas = h.filas
    .map((f, r) => {
      const celdas = f
        .map((v, c) => {
          if (v === null || v === undefined || v === "") return "";
          const ref = `${columna(c)}${r + 1}`;
          const estilo = r === 0 ? 1 : 2;
          return typeof v === "number" && Number.isFinite(v)
            ? `<c r="${ref}" s="${estilo}"><v>${v}</v></c>`
            : `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${xml(String(v))}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${celdas}</row>`;
    })
    .join("");
  const rango = `A1:${columna(nCol - 1)}${Math.max(1, h.filas.length)}`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${filas}</sheetData><autoFilter ref="${rango}"/></worksheet>`;
}

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1ECE6"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const CAB = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml";

export function libroXlsx(hojas: Hoja[]): Uint8Array<ArrayBuffer> {
  const n = hojas.map((_, i) => i + 1);
  const archivos: Record<string, string> = {
    "[Content_Types].xml": `${CAB}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TIPO}.styles+xml"/>${n.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="${TIPO}.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${CAB}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${CAB}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets>${hojas.map((h, i) => `<sheet name="${xml(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${CAB}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${n.map((i) => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": ESTILOS,
  };
  hojas.forEach((h, i) => (archivos[`xl/worksheets/sheet${i + 1}.xml`] = hojaXml(h)));
  return zipSync(Object.fromEntries(Object.entries(archivos).map(([k, v]) => [k, strToU8(v)]))) as Uint8Array<ArrayBuffer>;
}
