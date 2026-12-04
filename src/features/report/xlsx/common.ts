// Header block, signature footer and file names shared by M1/M2/M3 (spec v2 §6).
import { vi } from '../../../constants/vi';
import type { SchoolHeader } from '../../../db/appSettings';
import type { LocalDate } from '../../../types/attendance';
import { Workbook, ref, type Cell, type SheetSpec } from './writer';

const D = vi.exportV2.doc;

export type ExportFont = 'Times New Roman' | 'Arial';
export interface ExportOptions {
  school: SchoolHeader;
  font: ExportFont;
  /** địa danh printed before the date; falls back to school.diaDanh */
  place?: string;
  /** date under "ngày … tháng … năm …" */
  date: LocalDate;
  /** show "XÁC NHẬN CỦA BAN GIÁM HIỆU" on the left */
  bgh: boolean;
}
export const DEFAULT_OPTS: ExportOptions = { school: { donViChuQuan: '', tenTruong: '' }, font: 'Times New Roman', date: '2026-01-01', bgh: true };

export const HEAD_ROWS = 6; // rows 1..6 are the header block; the table starts at row 7

export function setCell(sh: SheetSpec, r: number, c: number, cell: Cell) {
  let row = sh.rows.get(r);
  if (!row) sh.rows.set(r, (row = new Map()));
  row.set(c, cell);
}

/** Safe file name: ASCII, no diacritics, keeps letters, digits, space . _ - */
export const asciiName = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9 ._-]/g, '');

export const signDateText = (o: ExportOptions) => D.signDate(o.place ?? o.school.diaDanh ?? '', Number(o.date.slice(8, 10)), Number(o.date.slice(5, 7)), Number(o.date.slice(0, 4)));

/** Rows 1–5: ĐƠN VỊ CHỦ QUẢN / TRƯỜNG | quốc hiệu / tiêu ngữ, then title and class line. Merges across `lastCol`. */
export function headerBlock(wb: Workbook, sh: SheetSpec, o: ExportOptions, lastCol: number, title: string, line: string) {
  const mid = Math.max(2, Math.floor(lastCol / 2));
  const left = (bold: boolean) => wb.style({ bold, size: 12, h: 'center', v: 'center' });
  const { donViChuQuan, tenTruong } = o.school;
  setCell(sh, 1, 1, { v: donViChuQuan.trim().toUpperCase(), s: left(false) });
  setCell(sh, 2, 1, { v: tenTruong.trim() ? D.truong(tenTruong) : '', s: left(true) });
  setCell(sh, 1, mid + 1, { v: D.quocHieu, s: left(true) });
  setCell(sh, 2, mid + 1, { v: D.tieuNgu, s: left(true) });
  sh.merges!.push(`${ref(1, 1)}:${ref(mid, 1)}`, `${ref(1, 2)}:${ref(mid, 2)}`, `${ref(mid + 1, 1)}:${ref(lastCol, 1)}`, `${ref(mid + 1, 2)}:${ref(lastCol, 2)}`);
  setCell(sh, 4, 1, { v: title, s: wb.style({ bold: true, size: 14, h: 'center', v: 'center' }) });
  setCell(sh, 5, 1, { v: line, s: wb.style({ size: 12, h: 'center', v: 'center' }) });
  sh.merges!.push(`${ref(1, 4)}:${ref(lastCol, 4)}`, `${ref(1, 5)}:${ref(lastCol, 5)}`);
  for (const [r, h] of [[1, 17], [2, 17], [3, 8], [4, 24], [5, 18], [6, 6]] as const) sh.rowHeights!.set(r, h);
}

/** Signature block from `row`: date right, BGH left (optional), GVCN right with room to sign, teacher name. Returns the next free row. */
export function footerBlock(wb: Workbook, sh: SheetSpec, o: ExportOptions, lastCol: number, row: number, teacher: string, role: string = D.gvcn): number {
  const mid = Math.max(2, Math.floor(lastCol / 2));
  const st = (bold: boolean, italic = false) => wb.style({ bold, size: 12, h: 'center', v: 'center', ...(italic ? { color: '374151' } : {}) });
  const right = (r: number, v: string, bold: boolean, italic = false) => {
    setCell(sh, r, mid + 1, { v, s: st(bold, italic) });
    sh.merges!.push(`${ref(mid + 1, r)}:${ref(lastCol, r)}`);
  };
  const leftCell = (r: number, v: string, bold: boolean, italic = false) => {
    setCell(sh, r, 1, { v, s: st(bold, italic) });
    sh.merges!.push(`${ref(1, r)}:${ref(mid, r)}`);
  };
  right(row, signDateText(o), false, true);
  right(row + 1, role, true);
  right(row + 2, D.sign, false, true);
  if (o.bgh) { leftCell(row + 1, D.bgh, true); leftCell(row + 2, D.bghSign, false, true); }
  for (const r of [row + 3, row + 4]) sh.rowHeights!.set(r, 22); // room to sign
  right(row + 5, teacher, true);
  return row + 6;
}
