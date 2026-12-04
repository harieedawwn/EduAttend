// Term and week statistics for the M2 / M3 exports and their print views (spec v2 §6). Pure: no DB access.
import { isAbsent, isLate, type ClassSettings, type LocalClass, type LocalDate, type Mark, type Session, type Slot, type Student } from '../../../types/attendance';
import { yearStartOf } from '../../../lib/attention';
import { DEFAULT_SEM2_START, DEFAULT_YEAR_END } from '../../../lib/settings';
import { countedSessions } from '../../../lib/mainSession';
import { inPeriod } from '../../../lib/enrolment';
import { weekOf } from '../../../lib/schoolDays';

export type Term = 'hk1' | 'hk2' | 'year';
export interface Range { from: LocalDate; to: LocalDate; /** first day of the school year this range sits in */ yearFrom: LocalDate; y0: number }

export interface Source {
  cls: Pick<LocalClass, 'settings' | 'createdAt'>;
  students: Student[]; // whole roster incl. archived, roster order
  sessions: Session[];
  marks: Mark[];
}

const dayBefore = (d: LocalDate) => { const x = new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)) - 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/** HK1 = year start → day before sem2Start; HK2 = sem2Start → yearEnd; year = both. `ref` picks the school year. */
export function termRange(s: Pick<ClassSettings, 'schoolYearStart' | 'sem2Start' | 'yearEnd'>, term: Term, ref: LocalDate): Range {
  const yearFrom = yearStartOf(ref, s.schoolYearStart);
  const y0 = Number(yearFrom.slice(0, 4));
  const at = (mmdd: string) => `${mmdd < s.schoolYearStart ? y0 + 1 : y0}-${mmdd}`;
  const sem2 = at(s.sem2Start ?? DEFAULT_SEM2_START);
  const end = at(s.yearEnd ?? DEFAULT_YEAR_END);
  if (term === 'hk1') return { from: yearFrom, to: dayBefore(sem2), yearFrom, y0 };
  if (term === 'hk2') return { from: sem2, to: end, yearFrom, y0 };
  return { from: yearFrom, to: end, yearFrom, y0 };
}

export interface PeriodRow { student: Student; excused: number; unexcused: number; late: number; /** P+K since the school-year start, up to range.to */ year: number }
export interface PeriodStats { range: Range; held: number; rows: PeriodRow[] }

export function periodStats(i: Source, range: Range): PeriodStats {
  const main = countedSessions(i.sessions, i.cls.settings.mainSlot).filter((s) => s.date <= range.to);
  const ids = new Set(main.map((s) => s.id));
  const held = main.filter((s) => s.date >= range.from).length;
  const students = i.students.filter((s) => inPeriod(s, i.cls.createdAt, range.from, range.to));
  const rows = new Map<string, PeriodRow>(students.map((s) => [s.id, { student: s, excused: 0, unexcused: 0, late: 0, year: 0 }]));
  for (const m of i.marks) {
    if (!ids.has(m.sessionId)) continue;
    const r = rows.get(m.studentId);
    if (!r) continue;
    if (m.date >= range.yearFrom && isAbsent(m.status)) r.year++;
    if (m.date < range.from || m.date > range.to) continue;
    if (m.status === 'abs_ex') r.excused++;
    else if (m.status === 'abs_unex') r.unexcused++;
    else if (isLate(m.status)) r.late++;
  }
  return { range, held, rows: students.map((s) => rows.get(s.id)!) };
}

export interface WeekEntry { name: string; code: 'P' | 'K' | 'T'; time?: string }
export interface WeekDay { date: LocalDate; slot?: Slot; holiday: boolean; enrolled: number; present: number; P: number; K: number; T: number; entries: WeekEntry[] }
export interface WeekStats { monday: LocalDate; days: WeekDay[] }

/** Mon–Sat of the week containing `ref`. A day without a closed session has `slot` undefined and zero counts. */
export function weekStats(i: Source, ref: LocalDate): WeekStats {
  const dates = weekOf(ref);
  const counted = new Map(countedSessions(i.sessions, i.cls.settings.mainSlot).map((s) => [s.date, s]));
  const off = new Set(i.sessions.filter((s) => s.status === 'holiday').map((s) => s.date));
  const byStudent = new Map(i.students.map((s) => [s.id, s]));
  const days = dates.map((date): WeekDay => {
    const s = counted.get(date);
    const day: WeekDay = { date, slot: s?.slot, holiday: off.has(date), enrolled: 0, present: 0, P: 0, K: 0, T: 0, entries: [] };
    if (!s) return day;
    const who = i.students.filter((st) => inPeriod(st, i.cls.createdAt, date, date));
    const ids = new Set(who.map((w) => w.id));
    day.enrolled = who.length;
    for (const m of i.marks) {
      if (m.sessionId !== s.id || m.status === 'present' || !ids.has(m.studentId)) continue;
      const name = byStudent.get(m.studentId)!.name;
      if (m.status === 'abs_ex') { day.P++; day.entries.push({ name, code: 'P' }); }
      else if (m.status === 'abs_unex') { day.K++; day.entries.push({ name, code: 'K' }); }
      else { day.T++; day.entries.push({ name, code: 'T', time: m.time }); }
    }
    day.present = day.enrolled - day.P - day.K;
    return day;
  });
  return { monday: dates[0]!, days };
}

/** "10A1" → 10; 0 when the name has no leading digits. */
export const gradeOf = (name: string): number => Number(/^\s*(\d{1,2})/.exec(name)?.[1] ?? 0);

/** ISO week label "2026-W49" for the Monday of the week. */
export function isoWeekKey(monday: LocalDate): string {
  const d = new Date(Number(monday.slice(0, 4)), Number(monday.slice(5, 7)) - 1, Number(monday.slice(8, 10)));
  const t = new Date(d); t.setDate(t.getDate() + 3 - ((t.getDay() + 6) % 7)); // Thursday of this week
  const jan4 = new Date(t.getFullYear(), 0, 4);
  const wk = 1 + Math.round(((t.getTime() - jan4.getTime()) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
  return `${t.getFullYear()}-W${String(wk).padStart(2, '0')}`;
}
