// Thống kê (spec v2 §5): per student P, K, total, trễ for HK1 / HK2 / Cả năm, split at sem2Start. Pure.
import { isLate, type LocalClass, type LocalDate, type Mark, type Session, type Student } from '../../../types/attendance';
import { countedSessions } from '../../../lib/mainSession';
import { inPeriod } from '../../../lib/enrolment';
import { addDays } from '../../../lib/schoolDays';
import { YEAR_MAX, YEAR_WARN, yearStartOf } from '../../../lib/attention';
import { DEFAULT_SEM2_START, DEFAULT_YEAR_END } from '../../../lib/settings';

export type Term = 'hk1' | 'hk2' | 'year';
export interface TermRow { student: Student; ex: number; unex: number; late: number; total: number; run: number; runEnd?: LocalDate }
export interface TermStats { from: LocalDate; to: LocalDate; held: number; rows: TermRow[] }
export interface Attention { student: Student; run: number; runEnd?: LocalDate; year: number; severe: boolean }

export interface TermInput {
  cls: Pick<LocalClass, 'settings' | 'createdAt'>;
  students: Student[]; sessions: Session[]; marks: Mark[]; today: LocalDate;
}

/** The school year containing `today`, as [start, sem2Start, end] dates. */
export function yearBounds(today: LocalDate, s: TermInput['cls']['settings']): [LocalDate, LocalDate, LocalDate] {
  const start = yearStartOf(today, s.schoolYearStart);
  const y = Number(start.slice(0, 4));
  const inYear = (mmdd: string) => (mmdd >= s.schoolYearStart ? `${y}-${mmdd}` : `${y + 1}-${mmdd}`);
  return [start, inYear(s.sem2Start ?? DEFAULT_SEM2_START), inYear(s.yearEnd ?? DEFAULT_YEAR_END)];
}

export function termRange(term: Term, today: LocalDate, s: TermInput['cls']['settings']): [LocalDate, LocalDate] {
  const [start, sem2, end] = yearBounds(today, s);
  return term === 'hk1' ? [start, addDays(sem2, -1)] : term === 'hk2' ? [sem2, end] : [start, end];
}

export function termStats(i: TermInput, term: Term): TermStats {
  const [from, to] = termRange(term, i.today, i.cls.settings);
  const held = countedSessions(i.sessions, i.cls.settings.mainSlot).filter((s) => s.date >= from && s.date <= to);
  const students = i.students.filter((s) => inPeriod(s, i.cls.createdAt, from, to));
  const byKey = new Map(i.marks.map((m) => [`${m.sessionId}|${m.studentId}`, m]));
  const rows = students.map((student): TermRow => {
    const r: TermRow = { student, ex: 0, unex: 0, late: 0, total: 0, run: 0 };
    let cur = 0;
    for (const s of held) {
      const st = byKey.get(`${s.id}|${student.id}`)?.status;
      if (st === 'abs_ex') r.ex++;
      else if (st === 'abs_unex') r.unex++;
      else if (isLate(st)) r.late++;
      cur = st === 'abs_unex' ? cur + 1 : 0;
      if (cur >= 2 && cur >= r.run) { r.run = cur; r.runEnd = s.date; }
    }
    r.total = r.ex + r.unex;
    return r;
  });
  return { from, to, held: held.length, rows };
}

/** "Cần chú ý": ≥ 2 K liên tiếp in the term, or ≥ 35 buổi nghỉ in the school year (severe at 45 for THCS/THPT). */
export function attentionList(i: TermInput, term: Term): Attention[] {
  const t = termStats(i, term);
  const year = new Map(termStats(i, 'year').rows.map((r) => [r.student.id, r.total]));
  const thcs = i.cls.settings.level === 'thcs_thpt';
  return t.rows.flatMap((r) => {
    const y = year.get(r.student.id) ?? 0;
    const yearFlag = y >= YEAR_WARN;
    if (r.run < 2 && !yearFlag) return [];
    return [{ student: r.student, run: r.run, runEnd: r.runEnd, year: yearFlag ? y : 0, severe: thcs && y >= YEAR_MAX }];
  });
}
