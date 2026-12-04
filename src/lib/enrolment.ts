// Who belongs to a month / term (spec v2 §2). Pure.
import { parse } from '../sync/hlc';
import type { LocalDate, Student } from '../types/attendance';

const pad = (n: number) => String(n).padStart(2, '0');
const dateOfMs = (ms: number): LocalDate => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/** First day the student counts: own `enrolledAt`, else the class creation date (1.1 rows). */
export const enrolledOf = (s: Pick<Student, 'enrolledAt'>, classCreatedAt: number): LocalDate => s.enrolledAt ?? dateOfMs(classCreatedAt);

/** Day the student left: `archivedAt`; a 1.1 row that is archived has no date, so the day of its last write (hlc) stands in. */
export function archivedOf(s: Pick<Student, 'archived' | 'archivedAt' | 'hlc'>): LocalDate | undefined {
  if (s.archivedAt) return s.archivedAt;
  if (!s.archived) return undefined;
  const ms = s.hlc ? parse(s.hlc).ms : 0;
  return ms > 0 ? dateOfMs(ms) : '0000-00-00';
}

/** In the view of [firstDay, lastDay] iff enrolledAt ≤ lastDay and (not archived or archivedAt > firstDay). */
export function inPeriod(s: Pick<Student, 'enrolledAt' | 'archived' | 'archivedAt' | 'hlc'>, classCreatedAt: number, firstDay: LocalDate, lastDay: LocalDate): boolean {
  if (enrolledOf(s, classCreatedAt) > lastDay) return false;
  const left = archivedOf(s);
  return !left || left > firstDay;
}
