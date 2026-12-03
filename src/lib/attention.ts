// Attention signals (product.md §7), computed on device from closed main sessions. Pure: no DB access.
import { vi } from '../constants/vi';
import { isAbsent, isLate, type Level, type LocalDate, type Mark, type Session } from '../types/attendance';

export interface Flag { text: string; severe: boolean }
export interface AttentionInput {
  /** closed sessions of the class's main slot; open sessions and other slots are ignored */
  sessions: Session[];
  marks: Mark[];
  level: Level;
  today: LocalDate;
  /** "09-01" */
  schoolYearStart: string;
  mainSlot: 'S' | 'C';
}

export const YEAR_WARN = 35;
export const YEAR_MAX = 45;

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s: LocalDate) => { const [y, m, d] = s.split('-').map(Number); return new Date(y!, m! - 1, d!); };

/** First day of the school year containing `today`. */
export function yearStartOf(today: LocalDate, mmdd: string): LocalDate {
  const y = Number(today.slice(0, 4));
  return today.slice(5) >= mmdd ? `${y}-${mmdd}` : `${y - 1}-${mmdd}`;
}

/** Monday..Sunday (ISO week) around `today`. */
export function isoWeek(today: LocalDate): [LocalDate, LocalDate] {
  const d = parse(today);
  const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  return [ymd(mon), ymd(sun)];
}

/** studentId → flags (most important first). Students without flags are absent from the map. */
export function attention(i: AttentionInput): Map<string, Flag[]> {
  const closed = i.sessions.filter((s) => s.status === 'closed' && s.slot === i.mainSlot && s.date <= i.today).sort((a, b) => a.date.localeCompare(b.date));
  const ids = new Set(closed.map((s) => s.id));
  const bySession = new Map<string, Map<string, Mark>>();
  for (const m of i.marks) {
    if (!ids.has(m.sessionId)) continue;
    let mm = bySession.get(m.sessionId);
    if (!mm) bySession.set(m.sessionId, (mm = new Map()));
    mm.set(m.studentId, m);
  }
  const out = new Map<string, Flag[]>();
  const add = (sid: string, f: Flag) => { const a = out.get(sid) ?? []; a.push(f); out.set(sid, a); };

  // 1. abs_unex in the last 2 closed main sessions
  const last2 = closed.slice(-2);
  if (last2.length === 2) {
    const [a, b] = last2.map((s) => bySession.get(s.id) ?? new Map<string, Mark>());
    for (const [sid, m] of a!) if (m.status === 'abs_unex' && b!.get(sid)?.status === 'abs_unex') add(sid, { text: vi.attention.unexTwice, severe: false });
  }

  // 2. ≥ 3 lates this ISO week
  const [mon, sun] = isoWeek(i.today);
  const lates = new Map<string, number>();
  for (const s of closed) {
    if (s.date < mon || s.date > sun) continue;
    for (const m of bySession.get(s.id)?.values() ?? []) if (isLate(m.status)) lates.set(m.studentId, (lates.get(m.studentId) ?? 0) + 1);
  }
  for (const [sid, n] of lates) if (n >= 3) add(sid, { text: vi.attention.lateWeek(n), severe: false });

  // 3. THCS/THPT: year-to-date absences ≥ 35 (≥ 45 severe)
  if (i.level === 'thcs_thpt') {
    const from = yearStartOf(i.today, i.schoolYearStart);
    const abs = new Map<string, number>();
    for (const s of closed) {
      if (s.date < from) continue;
      for (const m of bySession.get(s.id)?.values() ?? []) if (isAbsent(m.status)) abs.set(m.studentId, (abs.get(m.studentId) ?? 0) + 1);
    }
    for (const [sid, n] of abs) if (n >= YEAR_WARN) add(sid, { text: vi.attention.yearAbsent(n), severe: n >= YEAR_MAX });
  }
  return out;
}
