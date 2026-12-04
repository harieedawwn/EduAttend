// The monthly register (docs/spec/excel.md §1). Lazy-loaded by "Xuất Excel".
import { vi } from '../../../constants/vi';
import { isLate, type LocalClass, type Mark, type Member, type Session, type Slot, type Student } from '../../../types/attendance';
import { yearStartOf } from '../../../lib/attention';
import { isHalfDay } from '../../../lib/mainSession';
import { dateOf, monthStats, rate } from '../stats';
import { Workbook, colLetter, ref, safeSheetName, type SheetSpec } from './writer';
import { DEFAULT_OPTS, HEAD_ROWS, asciiName, footerBlock, headerBlock, setCell as set, type ExportOptions } from './common';

const X = vi.report.xlsx;
const E = vi.exportV2;

export interface WorkbookInput {
  cls: LocalClass;
  students: Student[]; // whole roster incl. archived, roster order (monthStats picks the month's)
  sessions: Session[];
  marks: Mark[];
  members: Member[];
  year: number;
  month: number;
  /** school header, font, signature date; defaults to an empty header in Times New Roman */
  opts?: ExportOptions;
}

export function xlsxFileName(cls: string, month: number, year: number): string {
  return asciiName(X.file(cls, month, year));
}

const LETTER = { abs_ex: 'P', abs_unex: 'K', late_ex: 'T', late_unex: 'T', present: '' } as const;
const slotText = (s: Slot) => (s === 'S' || s === 'C' ? X.slot[s] : X.slot.T(Number(s.slice(1))));
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function buildAttendanceWorkbook(i: WorkbookInput): Uint8Array {
  const { year, month } = i;
  const st = monthStats({ cls: i.cls, students: i.students, sessions: i.sessions, marks: i.marks, year, month });
  const o = i.opts ?? DEFAULT_OPTS;
  const wb = new Workbook(o.font);
  wb.title = X.title(i.cls.name, month, year);
  const thcs = i.cls.settings.level === 'thcs_thpt';

  // ---- Sheet 1
  const sh: SheetSpec = {
    name: X.sheet(month, year), cols: [], rows: new Map(), rowHeights: new Map([[HEAD_ROWS + 1, 26], [HEAD_ROWS + 2, 16]]), merges: [],
    freeze: { cols: 3, rows: HEAD_ROWS + 2 }, print: { landscape: true, fitWidth: true, fitHeight: st.rows.length <= 50, titleRows: [HEAD_ROWS + 1, HEAD_ROWS + 2], centerH: true, footer: true }, cf: [],
  };
  const dayC = (d: number) => 3 + d; // column of day d
  const last = dayC(st.days);
  const cP = last + 1, cK = last + 2, cT = last + 3, cL = last + 4, cR = last + 5, cY = last + 6, cH = last + 7;
  const heldAt = `$${colLetter(cH)}$3`;
  sh.cols.push({ min: 1, max: 1, width: 5 }, { min: 2, max: 2, width: 30 }, { min: 3, max: 3, width: 5 }, { min: 4, max: last, width: 3.2 },
    { min: cP, max: cT, width: 8 }, { min: cL, max: cL, width: 8 }, { min: cR, max: cR, width: 11 }, { min: cY, max: cY, width: 10 }, { min: cH, max: cH, width: 4, hidden: true });

  const base = { border: true, h: 'center', v: 'center', size: 10 } as const;
  const sHead = wb.style({ ...base, bold: true, wrap: true, fill: 'E5E7EB' });
  const sName = wb.style({ border: true, v: 'center', size: 12 });
  const sCtr = wb.style(base);
  const sSun = wb.style({ ...base, fill: 'F3F4F6' });
  const sWeekdaySun = wb.style({ ...base, bold: true, fill: 'D1D5DB' });
  const sMark = { P: wb.style({ ...base, fill: 'DBEAFE', color: '1E3A8A', bold: true }), K: wb.style({ ...base, fill: 'FEE2E2', color: '991B1B', bold: true }), T: wb.style({ ...base, fill: 'FEF3C7', color: '92400E', bold: true }) };
  const sRate = wb.style({ ...base, numFmt: '0.0' });

  const owner = i.members.find((m) => m.role === 'owner' && !m.revokedAt);
  const y0 = Number(yearStartOf(dateOf(year, month, st.days), i.cls.settings.schoolYearStart).slice(0, 4));
  headerBlock(wb, sh, o, cY, X.title(i.cls.name, month, year), E.doc.line(i.cls.name, y0, y0 + 1, owner?.name ?? ''));

  const H1 = HEAD_ROWS + 1, H2 = HEAD_ROWS + 2;
  const heldDates = new Set(st.sessions.map((s) => s.date));
  const sundays = (d: number) => new Date(year, month - 1, d).getDay() === 0;
  const C = vi.report.cols;
  const fixed: [number, string][] = [[1, C.stt], [2, C.name], [3, C.group], [cP, C.excused], [cK, C.unexcused], [cT, C.total], [cL, C.late], [cR, C.rate], [cY, C.year]];
  for (const [c, t] of fixed) {
    set(sh, H1, c, { v: t, s: sHead }); set(sh, H2, c, { s: sHead });
    sh.merges!.push(`${ref(c, H1)}:${ref(c, H2)}`);
  }
  for (let d = 1; d <= st.days; d++) {
    set(sh, H1, dayC(d), { v: d, s: sHead });
    set(sh, H2, dayC(d), { v: X.weekday[new Date(year, month - 1, d).getDay()]!, s: sundays(d) ? sWeekdaySun : sHead });
  }
  set(sh, 3, cH, { v: st.sessions.length });

  const first = H2 + 1;
  st.rows.forEach((row, n) => {
    const r = first + n;
    set(sh, r, 1, { v: n + 1, s: sCtr }); set(sh, r, 2, { v: row.student.name, s: sName }); set(sh, r, 3, { v: row.student.group, s: sCtr });
    for (let d = 1; d <= st.days; d++) {
      const date = dateOf(year, month, d);
      const m = row.byDate.get(date);
      if (m) { const L = LETTER[m.status]; set(sh, r, dayC(d), { v: L, s: sMark[L as 'P' | 'K' | 'T'] }); }
      else set(sh, r, dayC(d), { s: sundays(d) || !heldDates.has(date) ? sSun : sCtr });
    }
    const range = `${ref(4, r)}:${ref(last, r)}`; // day columns start at D
    const total = row.excused + row.unexcused;
    const rt = rate(st.sessions.length, total);
    set(sh, r, cP, { f: `COUNTIF(${range},"P")`, cv: row.excused, s: sCtr });
    set(sh, r, cK, { f: `COUNTIF(${range},"K")`, cv: row.unexcused, s: sCtr });
    set(sh, r, cT, { f: `${ref(cP, r)}+${ref(cK, r)}`, cv: total, s: sCtr });
    set(sh, r, cL, { f: `COUNTIF(${range},"T")`, cv: row.late, s: sCtr });
    set(sh, r, cR, { f: `IF(${heldAt}=0,"",ROUND((${heldAt}-${ref(cT, r)})/${heldAt}*100,1))`, cv: rt ?? '', s: sRate });
    set(sh, r, cY, { v: row.year, s: sCtr });
  });
  const lastRow = first + st.rows.length - 1;
  const n = st.rows.length;
  // totals under the grid: per held day Có mặt / Nghỉ P / Nghỉ K / Trễ (live formulas over the day column)
  const tl = lastRow + 1;
  const sTot = wb.style({ ...base, bold: true, fill: 'F3F4F6', h: 'left' });
  const lines: [string, (col: string) => string, (d: WeekLikeDay) => number][] = [
    [E.m1.present, (c) => `${n}-COUNTIF(${c}${first}:${c}${lastRow},"P")-COUNTIF(${c}${first}:${c}${lastRow},"K")`, (d) => d.present],
    [E.m1.pEx, (c) => `COUNTIF(${c}${first}:${c}${lastRow},"P")`, (d) => d.P],
    [E.m1.pUnex, (c) => `COUNTIF(${c}${first}:${c}${lastRow},"K")`, (d) => d.K],
    [E.m1.late, (c) => `COUNTIF(${c}${first}:${c}${lastRow},"T")`, (d) => d.T],
  ];
  const perDay = new Map<number, WeekLikeDay>();
  for (let d = 1; d <= st.days; d++) {
    const date = dateOf(year, month, d);
    let P = 0, K = 0, T = 0;
    for (const row of st.rows) { const m = row.byDate.get(date); if (m) { const L = LETTER[m.status]; if (L === 'P') P++; else if (L === 'K') K++; else if (L === 'T') T++; } }
    perDay.set(d, { present: n - P - K, P, K, T });
  }
  lines.forEach(([label, f, pick], k) => {
    const r = tl + k;
    set(sh, r, 1, { v: label, s: sTot }); set(sh, r, 2, { s: sTot }); set(sh, r, 3, { s: sTot });
    sh.merges!.push(`${ref(1, r)}:${ref(3, r)}`);
    for (let d = 1; d <= st.days; d++) {
      const held = heldDates.has(dateOf(year, month, d));
      set(sh, r, dayC(d), held ? { f: f(colLetter(dayC(d))), cv: pick(perDay.get(d)!), s: sCtr } : { s: sSun });
    }
  });
  const sumRow = tl + lines.length;
  const presentSum = [...perDay.entries()].reduce((a, [d, v]) => a + (heldDates.has(dateOf(year, month, d)) ? v.present : 0), 0);
  const classRate = st.sessions.length && n ? Math.round((presentSum / (n * st.sessions.length)) * 1000) / 10 : '';
  const sRow = wb.style({ size: 12, bold: true, v: 'center' });
  set(sh, sumRow, 1, { v: `${E.m1.held}: ${st.sessions.length}`, s: sRow });
  sh.merges!.push(`${ref(1, sumRow)}:${ref(10, sumRow)}`);
  set(sh, sumRow, 11, { v: `${E.m1.classRate}:`, s: wb.style({ size: 12, bold: true, h: 'right', v: 'center' }) });
  sh.merges!.push(`${ref(11, sumRow)}:${ref(last - 3, sumRow)}`);
  const pres = `${ref(4, tl)}:${ref(last, tl)}`;
  set(sh, sumRow, last - 2, { f: `IF(${heldAt}*${n}=0,"",ROUND(SUM(${pres})/(${heldAt}*${n})*100,1))`, cv: classRate, s: wb.style({ size: 12, bold: true, h: 'left', v: 'center', numFmt: '0.0' }) });
  sh.merges!.push(`${ref(last - 2, sumRow)}:${ref(cY, sumRow)}`);
  set(sh, sumRow + 1, 1, { v: X.legend, s: wb.style({ size: 11, v: 'center' }) });
  footerBlock(wb, sh, o, cY, sumRow + 3, owner?.name ?? '');
  if (thcs && st.rows.length) {
    const sq = `${ref(cY, first)}:${ref(cY, lastRow)}`;
    sh.cf!.push({ sqref: sq, rules: [{ op: 'greaterThanOrEqual', value: 45, dxf: wb.dxf({ fill: 'FECACA', bold: true }) }, { op: 'greaterThanOrEqual', value: 35, dxf: wb.dxf({ fill: 'FEF3C7' }) }] });
  }
  wb.sheets.push(sh);

  // ---- Sheet 2
  const d2: SheetSpec = {
    name: safeSheetName(X.detailSheet), rows: new Map(), freeze: { cols: 0, rows: 1 }, print: { landscape: false, fitWidth: true, titleRows: [1, 1], footer: true },
    cols: [{ min: 1, max: 1, width: 8 }, { min: 2, max: 2, width: 9 }, { min: 3, max: 3, width: 28 }, { min: 4, max: 4, width: 5 }, { min: 5, max: 5, width: 16 }, { min: 6, max: 6, width: 9 }, { min: 7, max: 7, width: 18 }, { min: 8, max: 8, width: 22 }],
  };
  const D = X.detailCols;
  [D.date, D.slot, D.name, D.group, D.status, D.time, D.reason, D.by].forEach((t, k) => set(d2, 1, k + 1, { v: t, s: sHead }));
  const prefix = dateOf(year, month, 1).slice(0, 7);
  // same buổi as Sheet 1 (one S/C per day) plus the month's closed tiết sessions
  const counted = new Set(st.sessions.map((s) => s.id));
  const sess = new Map(i.sessions.filter((s) => s.status === 'closed' && s.date.startsWith(prefix) && (counted.has(s.id) || !isHalfDay(s))).map((s) => [s.id, s]));
  const stu = new Map(i.students.map((s) => [s.id, s]));
  const who = new Map(i.members.map((m) => [m.id, m.name]));
  const items = i.marks.filter((m) => m.status !== 'present' && sess.has(m.sessionId) && stu.has(m.studentId))
    .sort((a, b) => a.date.localeCompare(b.date) || stu.get(a.studentId)!.name.localeCompare(stu.get(b.studentId)!.name, 'vi'));
  items.forEach((m, k) => {
    const r = k + 2, s = stu.get(m.studentId)!;
    const cells = [dm(m.date), slotText(sess.get(m.sessionId)!.slot), s.name, s.group, vi.mark.status[m.status], isLate(m.status) ? (m.time ?? '') : '', m.reason ? vi.mark.reasons[m.reason] : '', who.get(m.by) ?? ''];
    cells.forEach((v, c) => set(d2, r, c + 1, { v, s: sName }));
  });
  d2.autoFilter = `A1:H${Math.max(2, items.length + 1)}`;
  wb.sheets.push(d2);
  return wb.build();
}

interface WeekLikeDay { present: number; P: number; K: number; T: number }
