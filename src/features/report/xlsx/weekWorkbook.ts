// M3 Báo cáo tuần / sổ kiểm diện (spec v2 §6) + the hidden `_ea_meta` sheet the school merge (P24) reads.
import { vi } from '../../../constants/vi';
import type { LocalClass, Member } from '../../../types/attendance';
import { Workbook, colLetter, ref, type SheetSpec } from './writer';
import { DEFAULT_OPTS, HEAD_ROWS, asciiName, footerBlock, headerBlock, setCell as set, type ExportOptions } from './common';
import { gradeOf, isoWeekKey, weekStats, type Source } from './period';
import { yearStartOf } from '../../../lib/attention';

const E = vi.exportV2;
const M = E.m3;

export interface WeekInput extends Source { cls: LocalClass; members: Member[]; /** any date in the week */ ref: string; opts?: ExportOptions }
export interface EaMeta { v: 1; classId: string; className: string; grade: number; week: string; days: { date: string; slot: string; enrolled: number; present: number; P: number; K: number; T: number }[] }

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
export const weekFileName = (cls: string, key: string) => asciiName(M.file(cls, key));

export function buildWeekWorkbook(i: WeekInput): Uint8Array {
  const o = i.opts ?? DEFAULT_OPTS;
  const wk = weekStats(i, i.ref);
  const sat = wk.days[5]!.date;
  const key = isoWeekKey(wk.monday);
  const wb = new Workbook(o.font);
  const title = M.title(dm(wk.monday), `${dm(sat)}/${sat.slice(0, 4)}`);
  wb.title = title;
  const lastCol = 8; // label + Mon..Sat + Cộng tuần
  const sh: SheetSpec = {
    name: `${M.sheet} ${key.slice(5)}`, cols: [{ min: 1, max: 1, width: 18 }, { min: 2, max: 7, width: 17 }, { min: 8, max: 8, width: 11 }],
    rows: new Map(), rowHeights: new Map(), merges: [],
    print: { landscape: false, fitWidth: true, fitHeight: true, centerH: true, footer: true },
  };
  const base = { border: true, h: 'center', v: 'center', size: 12 } as const;
  const sHead = wb.style({ ...base, bold: true, fill: 'E5E7EB' });
  const sLabel = wb.style({ border: true, v: 'center', size: 12, bold: true, wrap: true });
  const sCtr = wb.style(base);
  const sOff = wb.style({ ...base, fill: 'F3F4F6' });
  const sNames = wb.style({ border: true, v: 'top', h: 'left', size: 11, wrap: true });
  const owner = i.members.find((m) => m.role === 'owner' && !m.revokedAt);
  const y0 = Number(yearStartOf(sat, i.cls.settings.schoolYearStart).slice(0, 4));
  headerBlock(wb, sh, o, lastCol, title, E.doc.line(i.cls.name, y0, y0 + 1, owner?.name ?? ''));

  const r0 = HEAD_ROWS + 1;
  const [rDay, rDate, rSlot, rEnr, rPres, rP, rK, rT, rNames] = [r0, r0 + 1, r0 + 2, r0 + 3, r0 + 4, r0 + 5, r0 + 6, r0 + 7, r0 + 8];
  const labels: [number, string][] = [[rDay, M.day], [rDate, M.date], [rSlot, M.slot], [rEnr, M.enrolled], [rPres, M.present], [rP, M.pEx], [rK, M.pUnex], [rT, M.late], [rNames, M.names]];
  for (const [r, t] of labels) set(sh, r, 1, { v: t, s: r <= rDate ? sHead : sLabel });
  let maxLines = 1;
  wk.days.forEach((d, k) => {
    const c = k + 2;
    const held = !!d.slot;
    set(sh, rDay, c, { v: M.weekday[k + 1 === 7 ? 0 : k + 1]!, s: sHead });
    set(sh, rDate, c, { v: dm(d.date), s: sHead });
    set(sh, rSlot, c, { v: d.holiday ? M.holiday : held ? vi.report.xlsx.slot[d.slot as 'S' | 'C'] : M.none, s: held ? sCtr : sOff });
    if (!held) { for (const r of [rEnr, rPres, rP, rK, rT]) set(sh, r, c, { s: sOff }); set(sh, rNames, c, { s: sOff }); return; }
    const col = colLetter(c);
    set(sh, rEnr, c, { v: d.enrolled, s: sCtr });
    set(sh, rPres, c, { f: `${col}${rEnr}-${col}${rP}-${col}${rK}`, cv: d.present, s: sCtr });
    set(sh, rP, c, { v: d.P, s: sCtr }); set(sh, rK, c, { v: d.K, s: sCtr }); set(sh, rT, c, { v: d.T, s: sCtr });
    const lines = d.entries.map((e) => M.entry(e.name, e.code, e.time));
    maxLines = Math.max(maxLines, lines.reduce((a, l) => a + Math.ceil(l.length / 19), 0));
    set(sh, rNames, c, { v: lines.join('\n'), s: sNames });
  });
  // Cộng tuần: sums over the held days (formulas over B..G)
  const sum = (r: number, pick: (d: (typeof wk.days)[number]) => number) => set(sh, r, 8, { f: `SUM(${ref(2, r)}:${ref(7, r)})`, cv: wk.days.reduce((a, d) => a + pick(d), 0), s: sHead });
  set(sh, rDay, 8, { v: M.weekTotal, s: sHead }); set(sh, rDate, 8, { s: sHead }); set(sh, rSlot, 8, { s: sHead });
  sh.merges!.push(`${ref(8, rDay)}:${ref(8, rSlot)}`);
  set(sh, rEnr, 8, { s: sOff });
  sum(rPres, (d) => d.present); sum(rP, (d) => d.P); sum(rK, (d) => d.K); sum(rT, (d) => d.T);
  set(sh, rNames, 8, { s: sOff });
  sh.rowHeights!.set(rNames, Math.min(400, Math.max(30, maxLines * 15 + 6)));
  footerBlock(wb, sh, o, lastCol, rNames + 2, owner?.name ?? '');
  wb.sheets.push(sh);

  const meta: EaMeta = {
    v: 1, classId: i.cls.id, className: i.cls.name, grade: gradeOf(i.cls.name), week: key,
    days: wk.days.filter((d) => d.slot).map((d) => ({ date: d.date, slot: d.slot!, enrolled: d.enrolled, present: d.present, P: d.P, K: d.K, T: d.T })),
  };
  const ms: SheetSpec = { name: E.meta, cols: [], rows: new Map(), state: 'veryHidden' };
  set(ms, 1, 1, { v: JSON.stringify(meta) });
  wb.sheets.push(ms);
  return wb.build();
}
