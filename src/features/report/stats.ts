// Month statistics for the report screen and the workbook. Pure: no DB access.
import { isAbsent, isLate, type LocalClass, type LocalDate, type Mark, type Session, type Student } from '../../types/attendance';
import { yearStartOf } from '../../lib/attention';
import { countedSessions } from '../../lib/mainSession';
import { inPeriod } from '../../lib/enrolment';

export interface MonthRow {
  student: Student;
  /** date → main-session mark status letter source; only non-present marks are stored */
  byDate: Map<LocalDate, Mark>;
  excused: number;
  unexcused: number;
  late: number;
  /** absences (P+K) from the school-year start to the end of this month */
  year: number;
}

export interface MonthStats {
  year: number;
  month: number; // 1..12
  days: number;
  /** counted sessions of the month (one buổi per day, see lib/mainSession), by date */
  sessions: Session[];
  rows: MonthRow[];
}

export const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();
export const dateOf = (y: number, m: number, d: number): LocalDate => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
export const monthKey = (d: LocalDate) => d.slice(0, 7);

export interface StatsInput {
  cls: Pick<LocalClass, 'settings' | 'createdAt'>;
  /** whole roster incl. archived, roster order: who belongs to the month is decided here (spec v2 §2) */
  students: Student[];
  sessions: Session[]; // whole class
  marks: Mark[]; // whole class
  year: number;
  month: number;
}

export function monthStats(i: StatsInput): MonthStats {
  const { mainSlot, schoolYearStart } = i.cls.settings;
  const days = daysInMonth(i.year, i.month);
  const from = dateOf(i.year, i.month, 1);
  const to = dateOf(i.year, i.month, days);
  const main = countedSessions(i.sessions, mainSlot).filter((s) => s.date <= to);
  const ids = new Set(main.map((s) => s.id));
  const sessions = main.filter((s) => s.date >= from);
  const yearFrom = yearStartOf(to, schoolYearStart);
  const students = i.students.filter((s) => inPeriod(s, i.cls.createdAt, from, to));
  const rows = new Map<string, MonthRow>(students.map((s) => [s.id, { student: s, byDate: new Map(), excused: 0, unexcused: 0, late: 0, year: 0 }]));
  for (const m of i.marks) {
    if (!ids.has(m.sessionId)) continue;
    const r = rows.get(m.studentId);
    if (!r) continue;
    if (m.date >= yearFrom && isAbsent(m.status)) r.year++;
    if (m.date < from) continue;
    if (m.status !== 'present') r.byDate.set(m.date, m);
    if (m.status === 'abs_ex') r.excused++;
    else if (m.status === 'abs_unex') r.unexcused++;
    else if (isLate(m.status)) r.late++;
  }
  return { year: i.year, month: i.month, days, sessions, rows: students.map((s) => rows.get(s.id)!) };
}

/** Attendance rate in %, one decimal; null when no session was held. */
export const rate = (sessions: number, absent: number): number | null =>
  sessions === 0 ? null : Math.round(((sessions - absent) / sessions) * 1000) / 10;

/** Months (as `yyyy-mm`, newest first): the school year's months up to `today` (12 at most), plus any month that already has a closed session (a holiday is not one). */
export function monthsWithSessions(sessions: Session[], today: LocalDate, schoolYearStart = '09-01'): string[] {
  const set = new Set(sessions.filter((s) => s.status === 'closed').map((s) => monthKey(s.date)));
  const from = yearStartOf(today, schoolYearStart);
  let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7));
  for (let i = 0; i < 12; i++, m++) {
    if (m > 12) { m = 1; y++; }
    const key = `${y}-${String(m).padStart(2, '0')}`;
    if (key > monthKey(today)) break;
    set.add(key);
  }
  set.add(monthKey(today));
  return [...set].sort().reverse();
}
