// Calendar helpers for "Nghỉ nhiều ngày" and "Báo cáo tuần". Pure, local dates (yyyy-mm-dd), no time zones.
import type { LocalDate } from '../types/attendance';

const parse = (d: LocalDate) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const addDays = (d: LocalDate, n: number): LocalDate => { const x = parse(d); x.setDate(x.getDate() + n); return fmt(x); };
export const isSunday = (d: LocalDate) => parse(d).getDay() === 0;

/** Longest range "Nghỉ nhiều ngày" accepts: a school term is far shorter, this only stops a typo in the year. */
export const RANGE_MAX_DAYS = 120;

/** Every date from..to inclusive except Sundays and the given holidays; empty when to < from or the range is absurd. */
export function schoolDays(from: LocalDate, to: LocalDate, holidays: ReadonlySet<LocalDate> = new Set()): LocalDate[] {
  const out: LocalDate[] = [];
  for (let d = from, i = 0; d <= to && i <= RANGE_MAX_DAYS; d = addDays(d, 1), i++) if (!isSunday(d) && !holidays.has(d)) out.push(d);
  return out;
}

/** Monday of the week containing `d`, then Monday..Saturday. */
export function weekOf(d: LocalDate): LocalDate[] {
  const back = (parse(d).getDay() + 6) % 7;
  const mon = addDays(d, -back);
  return Array.from({ length: 6 }, (_, i) => addDays(mon, i));
}
