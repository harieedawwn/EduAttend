// Minimal OOXML spreadsheet writer on fflate (docs/spec/excel.md §2). Generic: no attendance knowledge.
import { zipSync, strToU8 } from 'fflate';

export interface Style {
  bold?: boolean; size?: number; color?: string; fill?: string; border?: boolean;
  h?: 'left' | 'center' | 'right'; v?: 'top' | 'center'; wrap?: boolean; numFmt?: string;
}
export interface Cell {
  /** text, number or empty; strings are always written inline, so `=cmd` stays text */
  v?: string | number;
  /** formula without the leading "=" */
  f?: string;
  /** value cached next to the formula so viewers that do not recalculate still show it */
  cv?: string | number;
  s?: number;
}
export interface ColSpec { min: number; max: number; width: number; hidden?: boolean }
export interface CfRule { op: 'greaterThanOrEqual'; value: number; dxf: number }
export interface Dxf { fill?: string; bold?: boolean }
export interface SheetSpec {
  name: string;
  cols: ColSpec[];
  /** 1-based row → 1-based col → cell */
  rows: Map<number, Map<number, Cell>>;
  rowHeights?: Map<number, number>;
  merges?: string[];
  freeze?: { cols: number; rows: number };
  autoFilter?: string;
  cf?: { sqref: string; rules: CfRule[] }[];
  /** fitHeight: also fit to one page tall (≤ 50 students); footer: "Trang &P/&N" */
  print?: { landscape: boolean; fitWidth: boolean; fitHeight?: boolean; titleRows?: [number, number]; centerH?: boolean; footer?: boolean };
  /** veryHidden: cannot be unhidden from the Excel UI (the `_ea_meta` sheet) */
  state?: 'veryHidden';
}

export function colLetter(n: number): string {
  let s = '';
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
}
export const ref = (col: number, row: number) => `${colLetter(col)}${row}`;

// eslint-disable-next-line no-control-regex
const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
export const esc = (s: string) => s.replace(CTRL, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** Sheet names: ≤ 31 chars, none of []:*?/\ */
export const safeSheetName = (n: string) => n.replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Sheet';

export class Workbook {
  private fonts: string[];
  private fills: string[] = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  private borders: string[] = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
  private numFmts: string[] = [];
  private xfs: string[] = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  private cache = new Map<string, number>();
  private dxfs: string[] = [];
  readonly sheets: SheetSpec[] = [];
  title = '';
  constructor(readonly fontName: 'Times New Roman' | 'Arial' = 'Arial') { this.fonts = [`<font><sz val="10"/><name val="${fontName}"/></font>`]; }

  private idx(list: string[], xml: string) { const i = list.indexOf(xml); if (i >= 0) return i; list.push(xml); return list.length - 1; }

  /** Style registry keyed by JSON; returns the cellXfs index (0 = default). */
  style(s: Style): number {
    const key = JSON.stringify(s);
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;
    const font = this.idx(this.fonts, `<font>${s.bold ? '<b/>' : ''}<sz val="${s.size ?? 10}"/>${s.color ? `<color rgb="FF${s.color}"/>` : ''}<name val="${this.fontName}"/></font>`);
    const fill = s.fill ? this.idx(this.fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${s.fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const side = (n: string) => `<${n} style="thin"><color rgb="FF9CA3AF"/></${n}>`;
    const border = s.border ? this.idx(this.borders, `<border>${side('left')}${side('right')}${side('top')}${side('bottom')}<diagonal/></border>`) : 0;
    let nf = 0;
    if (s.numFmt) { this.idx(this.numFmts, s.numFmt); nf = 164 + this.numFmts.indexOf(s.numFmt); }
    const align = s.h || s.v || s.wrap ? `<alignment${s.h ? ` horizontal="${s.h}"` : ''}${s.v ? ` vertical="${s.v}"` : ''}${s.wrap ? ' wrapText="1"' : ''}/>` : '';
    const xf = `<xf numFmtId="${nf}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${nf ? ' applyNumberFormat="1"' : ''} applyFont="1"${fill ? ' applyFill="1"' : ''}${border ? ' applyBorder="1"' : ''}${align ? ' applyAlignment="1">' + align + '</xf>' : '/>'}`;
    const i = this.xfs.length;
    this.xfs.push(xf); this.cache.set(key, i);
    return i;
  }

  dxf(d: Dxf): number {
    this.dxfs.push(`<dxf>${d.bold ? '<font><b/></font>' : ''}${d.fill ? `<fill><patternFill patternType="solid"><fgColor rgb="FF${d.fill}"/><bgColor rgb="FF${d.fill}"/></patternFill></fill>` : ''}</dxf>`);
    return this.dxfs.length - 1;
  }

  private stylesXml() {
    const nf = this.numFmts.length ? `<numFmts count="${this.numFmts.length}">${this.numFmts.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`).join('')}</numFmts>` : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${nf}<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts><fills count="${this.fills.length}">${this.fills.join('')}</fills><borders count="${this.borders.length}">${this.borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="${this.dxfs.length}">${this.dxfs.join('')}</dxfs></styleSheet>`;
  }

  private sheetXml(sh: SheetSpec, first: boolean) {
    let maxC = 1, maxR = 1;
    const rowsXml: string[] = [];
    for (const r of [...sh.rows.keys()].sort((a, b) => a - b)) {
      const cells = sh.rows.get(r)!;
      maxR = Math.max(maxR, r);
      const h = sh.rowHeights?.get(r);
      const cx: string[] = [];
      for (const c of [...cells.keys()].sort((a, b) => a - b)) {
        maxC = Math.max(maxC, c);
        const cell = cells.get(c)!;
        const a = `r="${ref(c, r)}"${cell.s ? ` s="${cell.s}"` : ''}`;
        if (cell.f !== undefined) {
          const cv = cell.cv;
          const t = typeof cv === 'string' ? ' t="str"' : '';
          cx.push(`<c ${a}${t}><f>${esc(cell.f)}</f>${cv === undefined ? '' : `<v>${esc(String(cv))}</v>`}</c>`);
        } else if (typeof cell.v === 'number') cx.push(`<c ${a}><v>${cell.v}</v></c>`);
        else if (cell.v !== undefined && cell.v !== '') cx.push(`<c ${a} t="inlineStr"><is><t xml:space="preserve">${esc(cell.v)}</t></is></c>`);
        else cx.push(`<c ${a}/>`);
      }
      rowsXml.push(`<row r="${r}"${h ? ` ht="${h}" customHeight="1"` : ''}>${cx.join('')}</row>`);
    }
    const p = sh.print;
    const pane = sh.freeze
      ? `<pane${sh.freeze.cols ? ` xSplit="${sh.freeze.cols}"` : ''}${sh.freeze.rows ? ` ySplit="${sh.freeze.rows}"` : ''} topLeftCell="${ref(sh.freeze.cols + 1, sh.freeze.rows + 1)}" activePane="${sh.freeze.cols && sh.freeze.rows ? 'bottomRight' : sh.freeze.rows ? 'bottomLeft' : 'topRight'}" state="frozen"/>`
      : '';
    const cols = sh.cols.length ? `<cols>${sh.cols.map((c) => `<col min="${c.min}" max="${c.max}" width="${c.width}" customWidth="1"${c.hidden ? ' hidden="1"' : ''}/>`).join('')}</cols>` : '';
    let prio = 1;
    const cf = (sh.cf ?? []).map((g) => `<conditionalFormatting sqref="${g.sqref}">${g.rules.map((r) => `<cfRule type="cellIs" dxfId="${r.dxf}" priority="${prio++}" operator="${r.op}"><formula>${r.value}</formula></cfRule>`).join('')}</conditionalFormatting>`).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
      + `<sheetPr>${p?.fitWidth ? '<pageSetUpPr fitToPage="1"/>' : ''}</sheetPr><dimension ref="A1:${ref(maxC, maxR)}"/>`
      + `<sheetViews><sheetView workbookViewId="0"${first ? ' tabSelected="1"' : ''}>${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols}`
      + `<sheetData>${rowsXml.join('')}</sheetData>${sh.autoFilter ? `<autoFilter ref="${sh.autoFilter}"/>` : ''}`
      + `${sh.merges?.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}${cf}`
      + `${p ? `<printOptions${p.centerH ? ' horizontalCentered="1"' : ''}/>` : ''}<pageMargins left="0.4" right="0.4" top="0.4" bottom="0.4" header="0.3" footer="0.3"/>`
      + `${p ? `<pageSetup paperSize="9" orientation="${p.landscape ? 'landscape' : 'portrait'}"${p.fitWidth ? ` fitToWidth="1" fitToHeight="${p.fitHeight ? 1 : 0}"` : ''}/>` : ''}`
      + `${p?.footer ? `<headerFooter><oddFooter>${esc('&CTrang &P/&N')}</oddFooter></headerFooter>` : ''}</worksheet>`;
  }

  /** Returns the .xlsx bytes. */
  build(): Uint8Array {
    const n = this.sheets.length;
    const names = this.sheets.map((s) => safeSheetName(s.name));
    const defined = this.sheets.map((s, i) => s.print?.titleRows
      ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${esc(names[i]!.replace(/'/g, "''"))}'!$${s.print.titleRows[0]}:$${s.print.titleRows[1]}</definedName>` : '').join('');
    const idx = (f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i + 1)).join('');
    const files: Record<string, Uint8Array> = {
      '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${idx((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`),
      '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`),
      'docProps/app.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>EduAttend</Application></Properties>`),
      'docProps/core.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(this.title)}</dc:title><dc:creator>EduAttend</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:created></cp:coreProperties>`),
      'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${names.map((nm, i) => `<sheet name="${esc(nm)}" sheetId="${i + 1}"${this.sheets[i]!.state ? ` state="${this.sheets[i]!.state}"` : ''} r:id="rId${i + 1}"/>`).join('')}</sheets>${defined ? `<definedNames>${defined}</definedNames>` : ''}</workbook>`),
      'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${idx((i) => `<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`)}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
      'xl/styles.xml': strToU8(this.stylesXml()),
    };
    this.sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(this.sheetXml(s, i === 0)); });
    return zipSync(files, { level: 6 });
  }
}
