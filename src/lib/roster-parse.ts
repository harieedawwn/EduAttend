// Roster import (docs/spec/excel.md §3): paste text or first text column of .xlsx/.csv.
import { unzipSync, strFromU8 } from 'fflate';
import { NAME_MAX, caseName } from './text';

const HEADER = /^(stt|họ và tên|ho va ten|họ tên|ho ten)$/i;
const NUMBERING = /^\s*\d+[.)\-–\s]+/;
const MAX_FILE = 5 * 1024 * 1024;
const MAX_ENTRY = 20 * 1024 * 1024;

/** Clean one raw cell/line into a name, or '' when it should be skipped. */
export function cleanName(raw: string): string {
  const cell = raw.replace(NUMBERING, '').split('\t').map((c) => c.trim()).find(Boolean) ?? '';
  const n = cell.replace(/\s+/g, ' ').trim();
  if (!n || HEADER.test(n) || /^\d+$/.test(n)) return '';
  return caseName(n).slice(0, NAME_MAX).trim();
}

/** How many pasted lines are longer than the 100-character limit (they are cut; the sheet says so). */
export function countTooLong(text: string): number {
  return text.split(/\r?\n|;/).filter((l) => l.replace(NUMBERING, '').split('\t').map((c) => c.trim()).find(Boolean)?.replace(/\s+/g, ' ').length! > NAME_MAX).length;
}

/** Pasted text → names. Splits on lines and semicolons; first tab cell per line. */
export function parsePaste(text: string): string[] {
  return text.split(/\r?\n|;/).map(cleanName).filter(Boolean);
}

// ---- file import ----

function sharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return Array.from(doc.getElementsByTagName('si')).map((si) => Array.from(si.getElementsByTagName('t')).map((t) => t.textContent ?? '').join(''));
}

const colIndex = (ref: string) => [...ref.replace(/\d+/g, '')].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;

function sheetColumns(xml: string, strings: string[]): Map<number, string[]> {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const cols = new Map<number, string[]>();
  for (const row of Array.from(doc.getElementsByTagName('row'))) {
    for (const c of Array.from(row.getElementsByTagName('c'))) {
      const t = c.getAttribute('t');
      const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      const inline = Array.from(c.getElementsByTagName('t')).map((x) => x.textContent ?? '').join('');
      const val = t === 's' ? strings[Number(v)] ?? '' : t === 'inlineStr' ? inline : v;
      const i = colIndex(c.getAttribute('r') ?? 'A1');
      const list = cols.get(i) ?? [];
      list.push(val);
      cols.set(i, list);
    }
  }
  return cols;
}

/** First column that is mostly text with ≥ 2 words per cell. */
function pickColumn(cols: Map<number, string[]>): string[] {
  for (const i of [...cols.keys()].sort((a, b) => a - b)) {
    const cells = (cols.get(i) ?? []).map(cleanName).filter(Boolean);
    if (cells.length && cells.filter((c) => c.split(' ').length >= 2).length / cells.length > 0.6) return cells;
  }
  return [];
}

export function parseCsv(text: string): string[] {
  const rows = text.split(/\r?\n/).map((l) => l.split(/[,;\t]/).map((c) => c.replace(/^"|"$/g, '')));
  const cols = new Map<number, string[]>();
  rows.forEach((r) => r.forEach((c, i) => cols.set(i, [...(cols.get(i) ?? []), c])));
  return pickColumn(cols);
}

export function parseXlsx(buf: Uint8Array): string[] {
  if (buf.byteLength > MAX_FILE) throw new Error('too-big');
  const files = unzipSync(buf, { filter: (f) => { if (f.originalSize > MAX_ENTRY) throw new Error('too-big'); return /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(f.name); } });
  const sheetName = Object.keys(files).filter((n) => n.startsWith('xl/worksheets/')).sort()[0];
  if (!sheetName) throw new Error('no-sheet');
  const strings = sharedStrings(files['xl/sharedStrings.xml'] ? strFromU8(files['xl/sharedStrings.xml']) : undefined);
  return pickColumn(sheetColumns(strFromU8(files[sheetName]!), strings));
}

/** Read a picked file; throws on unreadable input (caller shows vi.errors.fileRead). */
export async function parseRosterFile(file: File): Promise<string[]> {
  if (file.size > MAX_FILE) throw new Error('too-big');
  if (/\.(csv|txt)$/i.test(file.name)) return parseCsv(await file.text());
  const names = parseXlsx(new Uint8Array(await file.arrayBuffer()));
  return names;
}
