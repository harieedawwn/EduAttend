// Which closed sessions count toward the register (bugs-1.0 #3, #16). Pure.
// Per day ONE buổi counts: the main-slot session if it was closed, otherwise the other closed S/C session.
// Tiết sessions never count; they only show in history and the detail sheet.
import type { LocalDate, Session } from '../types/attendance';

export const isHalfDay = (s: Pick<Session, 'slot'>) => s.slot === 'S' || s.slot === 'C';

/** One closed S/C session per date, sorted by date. */
export function countedSessions(sessions: readonly Session[], mainSlot: 'S' | 'C'): Session[] {
  const byDate = new Map<LocalDate, Session>();
  const off = new Set(sessions.filter((s) => s.status === 'holiday').map((s) => s.date)); // a holiday cancels the whole day
  for (const s of sessions) {
    if (s.status !== 'closed' || !isHalfDay(s) || off.has(s.date)) continue;
    const cur = byDate.get(s.date);
    if (!cur || (s.slot === mainSlot && cur.slot !== mainSlot)) byDate.set(s.date, s);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
