// M2 Tổng hợp học kỳ / cả năm (spec v2 §6). Student rows in STT theo sổ order; totals are formulas.
import { vi } from '../../../constants/vi';
import type { LocalClass, Member } from '../../../types/attendance';
import { Workbook, ref, type SheetSpec } from './writer';
import { DEFAULT_OPTS, HEAD_ROWS, asciiName, footerBlock, headerBlock, setCell as set, type ExportOptions } from './common';
import { periodStats, termRange, type Source, type Term } from './period';
import { YEAR_MAX, YEAR_WARN } from '../../../lib/attention';

const E = vi.exportV2;

export interface TermInput extends Source { cls: LocalClass; members: Member[]; term: Term; /** any date inside the school year */ ref: string; opts?: ExportOptions }

export const termFileName = (cls: string, term: Term, y0: number) => asciiName(E.m2.file(cls, E.m2.fileTerm[term], y0, y0 + 1));

export function buildTermWorkbook(i: TermInput): Uint8Array {
  const o = i.opts ?? DEFAULT_OPTS;
  const range = termRange(i.cls.settings, i.term, i.ref);
  const st = periodStats(i, range);
  const thcs = i.cls.settings.level === 'thcs_thpt';
  const termName = E.terms[i.term];
  const wb = new Workbook(o.font);
  wb.title = E.m2.title(termName, range.y0, range.y0 + 1);
  const lastCol = thcs ? 7 : 6;
  const sh: SheetSpec = {
    name: `${termName} ${range.y0}-${range.y0 + 1}`, cols: [{ min: 1, max: 1, width: 6 }, { min: 2, max: 2, width: 34 }, { min: 3, max: 6, width: 11 }, ...(thcs ? [{ min: 7, max: 7, width: 14 }] : [])],
    rows: new Map(), rowHeights: new Map(), merges: [], cf: [],
    print: { landscape: false, fitWidth: true, fitHeight: st.rows.length <= 50, titleRows: [HEAD_ROWS + 1, HEAD_ROWS + 1], centerH: true, footer: true },
  };
  const base = { border: true, h: 'center', v: 'center', size: 12 } as const;
  const sHead = wb.style({ ...base, bold: true, wrap: true, fill: 'E5E7EB' });
  const sName = wb.style({ border: true, v: 'center', size: 12 });
  const sCtr = wb.style(base);
  const sTot = wb.style({ ...base, bold: true, fill: 'F3F4F6' });
  const owner = i.members.find((m) => m.role === 'owner' && !m.revokedAt);
  headerBlock(wb, sh, o, lastCol, E.m2.title(termName, range.y0, range.y0 + 1), vi.exportV2.doc.line(i.cls.name, range.y0, range.y0 + 1, owner?.name ?? ''));
  const C = vi.report.cols;
  const hr = HEAD_ROWS + 1;
  sh.rowHeights!.set(hr, 32);
  [C.stt, C.name, C.excused, C.unexcused, C.total, C.late, ...(thcs ? [C.year] : [])].forEach((t, k) => set(sh, hr, k + 1, { v: t, s: sHead }));
  const first = hr + 1;
  st.rows.forEach((row, n) => {
    const r = first + n;
    const total = row.excused + row.unexcused;
    set(sh, r, 1, { v: n + 1, s: sCtr }); set(sh, r, 2, { v: row.student.name, s: sName });
    set(sh, r, 3, { v: row.excused, s: sCtr }); set(sh, r, 4, { v: row.unexcused, s: sCtr });
    set(sh, r, 5, { f: `${ref(3, r)}+${ref(4, r)}`, cv: total, s: sCtr });
    set(sh, r, 6, { v: row.late, s: sCtr });
    if (thcs) set(sh, r, 7, { v: row.year, s: sCtr });
  });
  const lastRow = first + st.rows.length - 1;
  const tr = lastRow + 1;
  set(sh, tr, 1, { v: E.m2.total, s: sTot }); set(sh, tr, 2, { v: E.m2.held(st.held), s: sTot });
  for (const c of [3, 4, 5, 6]) {
    const sum = st.rows.reduce((a, r) => a + (c === 3 ? r.excused : c === 4 ? r.unexcused : c === 5 ? r.excused + r.unexcused : r.late), 0);
    set(sh, tr, c, { f: st.rows.length ? `SUM(${ref(c, first)}:${ref(c, lastRow)})` : '0', cv: sum, s: sTot });
  }
  if (thcs) set(sh, tr, 7, { s: sTot });
  if (thcs && st.rows.length) {
    const sq = `${ref(7, first)}:${ref(7, lastRow)}`;
    sh.cf!.push({ sqref: sq, rules: [{ op: 'greaterThanOrEqual', value: YEAR_MAX, dxf: wb.dxf({ fill: 'FECACA', bold: true }) }, { op: 'greaterThanOrEqual', value: YEAR_WARN, dxf: wb.dxf({ fill: 'FEF3C7' }) }] });
  }
  footerBlock(wb, sh, o, lastCol, tr + 2, owner?.name ?? '');
  wb.sheets.push(sh);
  return wb.build();
}

/** Tab-separated "Nghỉ P<TAB>Nghỉ K" per student in roster order, for pasting into the school system's own template. */
export function termCopyColumns(i: Omit<TermInput, 'members' | 'cls'> & { cls: LocalClass }): string {
  const st = periodStats(i, termRange(i.cls.settings, i.term, i.ref));
  return st.rows.map((r) => `${r.excused}\t${r.unexcused}`).join('\n');
}
