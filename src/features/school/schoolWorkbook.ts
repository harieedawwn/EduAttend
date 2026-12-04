// "Gộp sổ kiểm diện các lớp" (spec v2 §7): M3 metas of many classes → one workbook per week, classes grouped by khối.
import { vi } from '../../constants/vi';
import { Workbook, ref, safeSheetName, type SheetSpec } from '../report/xlsx/writer';
import { DEFAULT_OPTS, HEAD_ROWS, asciiName, footerBlock, headerBlock, setCell as set, type ExportOptions } from '../report/xlsx/common';
import { gradeOf } from '../report/xlsx/period';
import { weekOf } from '../../lib/schoolDays';
import type { EaMeta } from '../report/xlsx/weekWorkbook';

const M = vi.school.merge;
export interface MergeFile { name: string; bytes: Uint8Array }
export interface Merged { weeks: Map<string, EaMeta[]>; skipped: { name: string; why: string }[]; ok: number }

/** Group parsed metas by week; the same class twice in a week keeps the first and lists the second as skipped. */
export function groupMetas(items: { name: string; meta?: EaMeta; skip?: string }[]): Merged {
  const weeks = new Map<string, EaMeta[]>();
  const skipped: Merged['skipped'] = [];
  let ok = 0;
  for (const it of items) {
    if (!it.meta) { skipped.push({ name: it.name, why: it.skip ?? M.noMeta }); continue; }
    const list = weeks.get(it.meta.week) ?? [];
    if (list.some((m) => m.classId === it.meta!.classId)) { skipped.push({ name: it.name, why: M.dup }); continue; }
    list.push(it.meta); weeks.set(it.meta.week, list); ok++;
  }
  return { weeks, skipped, ok };
}

/** Monday of an ISO week key "2026-W50". */
function mondayOf(key: string): string {
  const [y, w] = key.split('-W').map(Number) as [number, number];
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const d = new Date(jan4.getTime() + ((w - 1) * 7 - ((jan4.getUTCDay() + 6) % 7)) * 86400000);
  return d.toISOString().slice(0, 10);
}
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const weekdayIdx = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = Monday

export const schoolFileName = (key: string) => asciiName(M.file(key));

export function buildSchoolWorkbook(m: Merged, opts: ExportOptions = DEFAULT_OPTS): Uint8Array {
  const o = opts;
  const wb = new Workbook(o.font);
  const lastCol = 10; // Lớp, Sĩ số, T2..T7, Cộng tuần, Ghi chú
  const keys = [...m.weeks.keys()].sort();
  for (const key of keys) {
    const metas = m.weeks.get(key)!;
    const mon = mondayOf(key), sat = weekOf(mon)[5]!;
    const title = M.title1(dm(mon), `${dm(sat)}/${sat.slice(0, 4)}`);
    if (!wb.title) wb.title = title;
    const sh: SheetSpec = {
      name: safeSheetName(`${M.sheet} ${key.slice(5)}`), cols: [{ min: 1, max: 1, width: 14 }, { min: 2, max: 2, width: 9 }, { min: 3, max: 8, width: 9 }, { min: 9, max: 9, width: 11 }, { min: 10, max: 10, width: 28 }],
      rows: new Map(), rowHeights: new Map(), merges: [],
      print: { landscape: false, fitWidth: true, fitHeight: true, centerH: true, footer: true },
    };
    const base = { border: true, h: 'center', v: 'center', size: 12 } as const;
    const sHead = wb.style({ ...base, bold: true, fill: 'E5E7EB', wrap: true });
    const sCtr = wb.style(base);
    const sCls = wb.style({ border: true, v: 'center', size: 12 });
    const sNote = wb.style({ border: true, v: 'center', size: 11, wrap: true });
    const sSum = wb.style({ ...base, bold: true, fill: 'F3F4F6' });
    const sSumL = wb.style({ border: true, v: 'center', size: 12, bold: true, fill: 'F3F4F6' });
    const y0 = Number(mon.slice(0, 4)) - (Number(mon.slice(5, 7)) < 8 ? 1 : 0);
    headerBlock(wb, sh, o, lastCol, title, M.line(y0, y0 + 1));

    const head = HEAD_ROWS + 1;
    const days = vi.exportV2.m3.weekday;
    [M.cls, M.enrolled, ...[1, 2, 3, 4, 5, 6].map((i) => `${days[i]}`), M.weekTotal, M.note].forEach((t, i) => set(sh, head, i + 1, { v: t, s: sHead }));
    sh.rowHeights!.set(head, 32);
    let r = head + 1;
    const khoiRows: number[] = [];
    const grades = [...new Set(metas.map((x) => gradeOf(x.className)))].sort((a, b) => a - b);
    for (const g of grades) {
      const rows = metas.filter((x) => gradeOf(x.className) === g).sort((a, b) => a.className.localeCompare(b.className, 'vi', { numeric: true }));
      const first = r;
      for (const x of rows) {
        const per = Array<number | undefined>(6).fill(undefined);
        let enr = 0, P = 0, K = 0, T = 0;
        for (const d of [...x.days].sort((a, b) => a.date.localeCompare(b.date))) {
          const i = weekdayIdx(d.date);
          if (i > 5) continue;
          per[i] = (per[i] ?? 0) + d.P + d.K;
          enr = d.enrolled; P += d.P; K += d.K; T += d.T;
        }
        set(sh, r, 1, { v: x.className, s: sCls }); set(sh, r, 2, { v: enr, s: sCtr });
        per.forEach((n, i) => set(sh, r, i + 3, n === undefined ? { s: sCtr } : { v: n, s: sCtr }));
        const tot = per.reduce<number>((a, n) => a + (n ?? 0), 0);
        set(sh, r, 9, { f: `SUM(${ref(3, r)}:${ref(8, r)})`, cv: tot, s: sCtr });
        set(sh, r, 10, { v: M.noteText(P, K, T), s: sNote });
        r++;
      }
      // Cộng khối: formulas over the class rows above
      const tots = [2, 3, 4, 5, 6, 7, 8, 9].map((c) => {
        let v = 0;
        for (let k = first; k < r; k++) { const cell = sh.rows.get(k)!.get(c)!; v += Number(cell.cv ?? cell.v ?? 0); }
        return v;
      });
      set(sh, r, 1, { v: M.khoi(g), s: sSumL });
      [2, 3, 4, 5, 6, 7, 8, 9].forEach((c, i) => set(sh, r, c, { f: `SUM(${ref(c, first)}:${ref(c, r - 1)})`, cv: tots[i]!, s: sSum }));
      set(sh, r, 10, { s: sSum });
      khoiRows.push(r); r++;
    }
    // Cộng toàn trường: sum of the khối rows only (class rows are not counted twice)
    set(sh, r, 1, { v: M.all, s: sSumL });
    [2, 3, 4, 5, 6, 7, 8, 9].forEach((c) => {
      const v = khoiRows.reduce((a, k) => a + Number(sh.rows.get(k)!.get(c)!.cv ?? 0), 0);
      set(sh, r, c, { f: khoiRows.map((k) => ref(c, k)).join('+'), cv: v, s: sSum });
    });
    set(sh, r, 10, { s: sSum });
    footerBlock(wb, sh, o, lastCol, r + 2, o.school.hieuTruong ?? '', M.hieuTruong);
    wb.sheets.push(sh);
  }
  return wb.build();
}
