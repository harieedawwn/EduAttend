// Print-view models: the same three layouts as the workbooks, as plain tables (spec v2 §6). Pure.
import { vi } from '../../../constants/vi';
import { yearStartOf } from '../../../lib/attention';
import { dateOf, monthStats } from '../stats';
import { signDateText, type ExportOptions } from '../xlsx/common';
import { periodStats, termRange, weekStats, type Source, type Term } from '../xlsx/period';
import type { LocalClass, LocalDate, Member } from '../../../types/attendance';

const E = vi.exportV2;

export interface PCell { t: string | number; c?: 'P' | 'K' | 'T' | 'off' | 'name' | 'head' | 'bold' | 'names'; span?: number; rowSpan?: number }
export interface PrintDoc {
  landscape: boolean;
  title: string;
  line: string;
  head: PCell[][];
  body: PCell[][];
  legend?: string;
  /** extra rows below the table (summary line) */
  note?: string;
  school: ExportOptions['school'];
  signDate: string;
  teacher: string;
  bgh: boolean;
}

interface Base extends Source { cls: LocalClass; members: Member[]; opts: ExportOptions }
const ownerOf = (m: Member[]) => m.find((x) => x.role === 'owner' && !x.revokedAt)?.name ?? '';
const frame = (i: Base, landscape: boolean, title: string, y0: number) => ({
  landscape, title, line: E.doc.line(i.cls.name, y0, y0 + 1, ownerOf(i.members)),
  school: i.opts.school, signDate: signDateText(i.opts), teacher: ownerOf(i.members), bgh: i.opts.bgh,
});
const LETTER = { abs_ex: 'P', abs_unex: 'K', late_ex: 'T', late_unex: 'T', present: '' } as const;
const dm = (d: LocalDate) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function printM1(i: Base & { year: number; month: number }): PrintDoc {
  const st = monthStats(i);
  const X = vi.report.xlsx;
  const y0 = Number(yearStartOf(dateOf(i.year, i.month, st.days), i.cls.settings.schoolYearStart).slice(0, 4));
  const held = new Set(st.sessions.map((s) => s.date));
  const C = vi.report.cols;
  const days = Array.from({ length: st.days }, (_, k) => k + 1);
  const wd = (d: number) => new Date(i.year, i.month - 1, d).getDay();
  const head: PCell[][] = [
    [{ t: C.stt, c: 'head', rowSpan: 2 }, { t: C.name, c: 'head', rowSpan: 2 }, { t: C.group, c: 'head', rowSpan: 2 }, ...days.map((d) => ({ t: d, c: 'head' as const })),
      ...[C.excused, C.unexcused, C.total, C.late, C.rate].map((t) => ({ t, c: 'head' as const, rowSpan: 2 }))],
    days.map((d) => ({ t: X.weekday[wd(d)]!, c: 'head' as const })),
  ];
  const body: PCell[][] = st.rows.map((r, n) => [
    { t: n + 1 }, { t: r.student.name, c: 'name' }, { t: r.student.group },
    ...days.map((d): PCell => { const date = dateOf(i.year, i.month, d); const m = r.byDate.get(date); const L = m ? LETTER[m.status] : ''; return L ? { t: L, c: L } : { t: '', c: wd(d) === 0 || !held.has(date) ? 'off' : undefined }; }),
    { t: r.excused }, { t: r.unexcused }, { t: r.excused + r.unexcused }, { t: r.late },
    { t: st.sessions.length ? Math.round(((st.sessions.length - r.excused - r.unexcused) / st.sessions.length) * 1000) / 10 : '' },
  ]);
  const n = st.rows.length;
  const dayCount = (d: number) => { const date = dateOf(i.year, i.month, d); let P = 0, K = 0, T = 0; for (const r of st.rows) { const m = r.byDate.get(date); const L = m ? LETTER[m.status] : ''; if (L === 'P') P++; else if (L === 'K') K++; else if (L === 'T') T++; } return { P, K, T }; };
  const tot = (label: string, pick: (c: { P: number; K: number; T: number }) => number): PCell[] => [
    { t: label, c: 'bold', span: 3 }, ...days.map((d): PCell => (held.has(dateOf(i.year, i.month, d)) ? { t: pick(dayCount(d)) } : { t: '', c: 'off' })), { t: '', span: 5 },
  ];
  body.push(tot(E.m1.present, (c) => n - c.P - c.K), tot(E.m1.pEx, (c) => c.P), tot(E.m1.pUnex, (c) => c.K), tot(E.m1.late, (c) => c.T));
  const present = days.reduce((a, d) => a + (held.has(dateOf(i.year, i.month, d)) ? n - dayCount(d).P - dayCount(d).K : 0), 0);
  const rate = st.sessions.length && n ? Math.round((present / (n * st.sessions.length)) * 1000) / 10 : '';
  return { ...frame(i, true, X.title(i.cls.name, i.month, i.year), y0), head, body, legend: X.legend, note: `${E.m1.held}: ${st.sessions.length} · ${E.m1.classRate}: ${rate}` };
}

export function printM2(i: Base & { term: Term; ref: LocalDate }): PrintDoc {
  const range = termRange(i.cls.settings, i.term, i.ref);
  const st = periodStats(i, range);
  const thcs = i.cls.settings.level === 'thcs_thpt';
  const C = vi.report.cols;
  const head: PCell[][] = [[C.stt, C.name, C.excused, C.unexcused, C.total, C.late, ...(thcs ? [C.year] : [])].map((t) => ({ t, c: 'head' as const }))];
  const body: PCell[][] = st.rows.map((r, n) => [{ t: n + 1 }, { t: r.student.name, c: 'name' }, { t: r.excused }, { t: r.unexcused }, { t: r.excused + r.unexcused }, { t: r.late }, ...(thcs ? [{ t: r.year }] : [])]);
  const sum = (f: (r: (typeof st.rows)[number]) => number) => st.rows.reduce((a, r) => a + f(r), 0);
  body.push([{ t: E.m2.total, c: 'bold' }, { t: E.m2.held(st.held), c: 'bold' }, { t: sum((r) => r.excused), c: 'bold' }, { t: sum((r) => r.unexcused), c: 'bold' }, { t: sum((r) => r.excused + r.unexcused), c: 'bold' }, { t: sum((r) => r.late), c: 'bold' }, ...(thcs ? [{ t: '' }] : [])]);
  return { ...frame(i, false, E.m2.title(E.terms[i.term], range.y0, range.y0 + 1), range.y0), head, body };
}

export function printM3(i: Base & { ref: LocalDate }): PrintDoc {
  const wk = weekStats(i, i.ref);
  const M = E.m3;
  const sat = wk.days[5]!.date;
  const y0 = Number(yearStartOf(sat, i.cls.settings.schoolYearStart).slice(0, 4));
  const slot = (d: (typeof wk.days)[number]) => (d.holiday ? M.holiday : d.slot ? vi.report.xlsx.slot[d.slot as 'S' | 'C'] : M.none);
  const row = (label: string, f: (d: (typeof wk.days)[number]) => PCell, total?: number): PCell[] => [{ t: label, c: 'bold' }, ...wk.days.map(f), { t: total ?? '', c: total === undefined ? 'off' : 'bold' }];
  const cnt = (f: (d: (typeof wk.days)[number]) => number) => (d: (typeof wk.days)[number]): PCell => (d.slot ? { t: f(d) } : { t: '', c: 'off' });
  const sumOf = (f: (d: (typeof wk.days)[number]) => number) => wk.days.reduce((a, d) => a + f(d), 0);
  const head: PCell[][] = [[{ t: M.day, c: 'head' }, ...wk.days.map((_, k) => ({ t: M.weekday[(k + 1) % 7]!, c: 'head' as const })), { t: M.weekTotal, c: 'head', rowSpan: 3 }], [{ t: M.date, c: 'head' }, ...wk.days.map((d) => ({ t: dm(d.date), c: 'head' as const }))], [{ t: M.slot, c: 'head' }, ...wk.days.map((d) => ({ t: slot(d), c: 'head' as const }))]];
  const body: PCell[][] = [
    row(M.enrolled, cnt((d) => d.enrolled)),
    row(M.present, cnt((d) => d.present), sumOf((d) => d.present)),
    row(M.pEx, cnt((d) => d.P), sumOf((d) => d.P)),
    row(M.pUnex, cnt((d) => d.K), sumOf((d) => d.K)),
    row(M.late, cnt((d) => d.T), sumOf((d) => d.T)),
    row(M.names, (d) => (d.slot ? { t: d.entries.map((e) => M.entry(e.name, e.code, e.time)).join('\n'), c: 'names' } : { t: '', c: 'off' })),
  ];
  return { ...frame(i, false, M.title(dm(wk.monday), `${dm(sat)}/${sat.slice(0, 4)}`), y0), head, body };
}
