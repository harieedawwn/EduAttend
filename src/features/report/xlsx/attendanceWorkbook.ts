// The monthly register (docs/spec/excel.md §1). Lazy-loaded by "Xuất Excel".
import { vi } from '../../../constants/vi';
import { isLate, type LocalClass, type Mark, type Member, type Session, type Slot, type Student } from '../../../types/attendance';
import { yearStartOf } from '../../../lib/attention';
import { isHalfDay } from '../../../lib/mainSession';
import { dateOf, monthStats, rate } from '../stats';
import { Workbook, colLetter, ref, safeSheetName, type Cell, type SheetSpec } from './writer';

const X = vi.report.xlsx;

export interface WorkbookInput {
  cls: LocalClass;
  students: Student[]; // whole roster incl. archived, roster order (monthStats picks the month's)
  sessions: Session[];
  marks: Mark[];
  members: Member[];
  year: number;
  month: number;
}

export function xlsxFileName(cls: string, month: number, year: number): string {
  const ascii = X.file(cls, month, year).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  return ascii.replace(/[^A-Za-z0-9 ._-]/g, '');
}

const LETTER = { abs_ex: 'P', abs_unex: 'K', late_ex: 'T', late_unex: 'T', present: '' } as const;
const slotText = (s: Slot) => (s === 'S' || s === 'C' ? X.slot[s] : X.slot.T(Number(s.slice(1))));
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const set = (sh: SheetSpec, r: number, c: number, cell: Cell) => {
  let row = sh.rows.get(r);
  if (!row) sh.rows.set(r, (row = new Map()));
  row.set(c, cell);
};

export function buildAttendanceWorkbook(i: WorkbookInput): Uint8Array {
  const { year, month } = i;
  const st = monthStats({ cls: i.cls, students: i.students, sessions: i.sessions, marks: i.marks, year, month });
  const wb = new Workbook();
  wb.title = X.title(i.cls.name, month, year);
  const thcs = i.cls.settings.level === 'thcs_thpt';

  // ---- Sheet 1
  const sh: SheetSpec = {
    name: X.sheet(month, year), cols: [], rows: new Map(), rowHeights: new Map([[1, 24], [4, 26], [5, 16]]), merges: [],
    freeze: { cols: 3, rows: 5 }, print: { landscape: true, fitWidth: true, titleRows: [4, 5], centerH: true }, cf: [],
  };
  const dayC = (d: number) => 3 + d; // column of day d
  const last = dayC(st.days);
  const cP = last + 1, cK = last + 2, cT = last + 3, cL = last + 4, cR = last + 5, cY = last + 6, cH = last + 7;
  const heldAt = `$${colLetter(cH)}$3`;
  sh.cols.push({ min: 1, max: 1, width: 5 }, { min: 2, max: 2, width: 28 }, { min: 3, max: 3, width: 5 }, { min: 4, max: last, width: 3.2 },
    { min: cP, max: cT, width: 8 }, { min: cL, max: cL, width: 8 }, { min: cR, max: cR, width: 11 }, { min: cY, max: cY, width: 10 }, { min: cH, max: cH, width: 4, hidden: true });

  const base = { border: true, h: 'center', v: 'center', size: 10 } as const;
  const sTitle = wb.style({ bold: true, size: 14, h: 'center', v: 'center' });
  const sHead = wb.style({ ...base, bold: true, wrap: true, fill: 'E5E7EB' });
  const sName = wb.style({ border: true, v: 'center' });
  const sCtr = wb.style(base);
  const sSun = wb.style({ ...base, fill: 'F3F4F6' });
  const sWeekdaySun = wb.style({ ...base, bold: true, fill: 'D1D5DB' });
  const sMark = { P: wb.style({ ...base, fill: 'DBEAFE', color: '1E3A8A', bold: true }), K: wb.style({ ...base, fill: 'FEE2E2', color: '991B1B', bold: true }), T: wb.style({ ...base, fill: 'FEF3C7', color: '92400E', bold: true }) };
  const sRate = wb.style({ ...base, numFmt: '0.0' });
  const sPlain = wb.style({ v: 'center' });

  set(sh, 1, 1, { v: X.title(i.cls.name, month, year), s: sTitle });
  sh.merges!.push(`A1:${ref(last + 6, 1)}`);
  const owner = i.members.find((m) => m.role === 'owner' && !m.revokedAt);
  const y0 = Number(yearStartOf(dateOf(year, month, st.days), i.cls.settings.schoolYearStart).slice(0, 4));
  const half = 3 + Math.ceil(st.days / 2);
  set(sh, 2, 1, { v: owner ? X.teacher(owner.name) : '', s: sPlain });
  set(sh, 2, half + 1, { v: X.schoolYear(y0, y0 + 1), s: wb.style({ h: 'right', v: 'center' }) });
  sh.merges!.push(`A2:${ref(half, 2)}`, `${ref(half + 1, 2)}:${ref(last + 6, 2)}`);

  const heldDates = new Set(st.sessions.map((s) => s.date));
  const sundays = (d: number) => new Date(year, month - 1, d).getDay() === 0;
  const C = vi.report.cols;
  const fixed: [number, string][] = [[1, C.stt], [2, C.name], [3, C.group], [cP, C.excused], [cK, C.unexcused], [cT, C.total], [cL, C.late], [cR, C.rate], [cY, C.year]];
  for (const [c, t] of fixed) {
    set(sh, 4, c, { v: t, s: sHead }); set(sh, 5, c, { s: sHead });
    sh.merges!.push(`${ref(c, 4)}:${ref(c, 5)}`);
  }
  for (let d = 1; d <= st.days; d++) {
    set(sh, 4, dayC(d), { v: d, s: sHead });
    set(sh, 5, dayC(d), { v: X.weekday[new Date(year, month - 1, d).getDay()]!, s: sundays(d) ? sWeekdaySun : sHead });
  }
  set(sh, 3, cH, { v: st.sessions.length });

  const first = 6;
  st.rows.forEach((row, n) => {
    const r = first + n;
    set(sh, r, 1, { v: n + 1, s: sCtr }); set(sh, r, 2, { v: row.student.name, s: sName }); set(sh, r, 3, { v: row.student.group, s: sCtr });
    for (let d = 1; d <= st.days; d++) {
      const date = dateOf(year, month, d);
      const m = row.byDate.get(date);
      if (m) { const L = LETTER[m.status]; set(sh, r, dayC(d), { v: L, s: sMark[L as 'P' | 'K' | 'T'] }); }
      else set(sh, r, dayC(d), { s: sundays(d) || !heldDates.has(date) ? sSun : sCtr });
    }
    const range = `${ref(4, r)}:${ref(last, r)}`;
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
  set(sh, lastRow + 2, 1, { v: X.legend, s: sPlain });
  if (thcs && st.rows.length) {
    const sq = `${ref(cY, first)}:${ref(cY, lastRow)}`;
    sh.cf!.push({ sqref: sq, rules: [{ op: 'greaterThanOrEqual', value: 45, dxf: wb.dxf({ fill: 'FECACA', bold: true }) }, { op: 'greaterThanOrEqual', value: 35, dxf: wb.dxf({ fill: 'FEF3C7' }) }] });
  }
  wb.sheets.push(sh);

  // ---- Sheet 2
  const d2: SheetSpec = {
    name: safeSheetName(X.detailSheet), rows: new Map(), freeze: { cols: 0, rows: 1 },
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
