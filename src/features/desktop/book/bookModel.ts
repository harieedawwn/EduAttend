// Sổ chuyên cần month grid (spec v2 §5), shaped like the paper register. Pure: no DB access.
import { isAbsent, isLate, type LocalClass, type LocalDate, type Mark, type MarkStatus, type Session, type Student } from '../../../types/attendance';
import { countedSessions, isHalfDay } from '../../../lib/mainSession';
import { inPeriod } from '../../../lib/enrolment';
import { parse } from '../../../sync/hlc';
import { dateOf, daysInMonth } from '../../report/stats';

export type DayKind = 'sunday' | 'holiday' | 'future' | 'none' | 'open' | 'closed';
export interface BookDay { date: LocalDate; d: number; wd: number; kind: DayKind; session?: Session }
export interface BookRow { student: Student; stt: number; cells: (Mark | undefined)[]; ex: number; unex: number; late: number }
export interface BookModel { year: number; month: number; days: BookDay[]; rows: BookRow[] }

export interface BookInput {
  cls: Pick<LocalClass, 'settings' | 'createdAt'>;
  students: Student[]; // whole roster incl. archived
  sessions: Session[];
  marks: Mark[];
  year: number; month: number; today: LocalDate;
}

/** P / K / T as on paper; present is blank. */
export const letterOf = (s?: MarkStatus): '' | 'P' | 'K' | 'T' =>
  s === 'abs_ex' ? 'P' : s === 'abs_unex' ? 'K' : isLate(s) ? 'T' : '';

/** A mark written after its buổi was chốt: the time of that edit, else null (drawn as a dot). */
export function editedAt(m: Mark | undefined, s: Session | undefined): number | null {
  if (!m || !s || s.status !== 'closed' || !s.closedAt || !m.hlc) return null;
  const ms = parse(m.hlc).ms;
  return ms > s.closedAt ? ms : null;
}

export function bookMonth(i: BookInput): BookModel {
  const { mainSlot } = i.cls.settings;
  const n = daysInMonth(i.year, i.month);
  const from = dateOf(i.year, i.month, 1), to = dateOf(i.year, i.month, n);
  const inMonth = i.sessions.filter((s) => s.date >= from && s.date <= to);
  const counted = new Map(countedSessions(inMonth, mainSlot).map((s) => [s.date, s]));
  const days: BookDay[] = Array.from({ length: n }, (_, k) => {
    const date = dateOf(i.year, i.month, k + 1);
    const wd = new Date(i.year, i.month - 1, k + 1).getDay();
    const day = inMonth.filter((s) => s.date === date);
    const closed = counted.get(date);
    const open = day.find((s) => s.slot === mainSlot && s.status === 'open') ?? day.find((s) => isHalfDay(s) && s.status === 'open');
    const kind: DayKind = day.some((s) => s.status === 'holiday') ? 'holiday' : wd === 0 ? 'sunday' : closed ? 'closed' : open ? 'open' : date > i.today ? 'future' : 'none';
    const session = kind === 'closed' ? closed : kind === 'open' ? open : undefined;
    return { date, d: k + 1, wd, kind, ...(session ? { session } : {}) };
  });
  const col = new Map(days.flatMap((d, k) => (d.session ? [[d.session.id, k] as const] : [])));
  const students = i.students.filter((s) => inPeriod(s, i.cls.createdAt, from, to)).sort((a, b) => a.order - b.order);
  const rows = new Map(students.map((s, k) => [s.id, { student: s, stt: k + 1, cells: new Array<Mark | undefined>(n).fill(undefined), ex: 0, unex: 0, late: 0 } as BookRow]));
  for (const m of i.marks) {
    const k = col.get(m.sessionId);
    const r = k === undefined ? undefined : rows.get(m.studentId);
    if (!r || k === undefined || m.status === 'present') continue;
    r.cells[k] = m;
    if (days[k]!.kind !== 'closed') continue; // only chốt buổi count, as in the report
    if (m.status === 'abs_ex') r.ex++;
    else if (isAbsent(m.status)) r.unex++;
    else r.late++;
  }
  return { year: i.year, month: i.month, days, rows: [...rows.values()] };
}
