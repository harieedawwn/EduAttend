// "Sao chép báo cáo" text (product.md §6, spec v2 §4.3): one buổi, or the week Mon–Sat. Pure; lines with zero count are omitted.
import { vi } from '../../constants/vi';
import { countedSessions } from '../../lib/mainSession';
import { reasonsOf } from '../../lib/reasons';
import { isAbsent, isLate, type LocalDate, type Mark, type Session, type Slot, type Student } from '../../types/attendance';

const T = vi.report.text;

export function slotText(slot: Slot): string {
  return slot === 'S' || slot === 'C' ? T.slot[slot] : T.slot.T(Number(slot.slice(1)));
}

const dmy = (d: LocalDate) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const dm = (d: LocalDate) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** "Sức khỏe, Việc gia đình: sốt cao" for the brackets after a name; '' when the mark has neither reasons nor a note. */
export function reasonText(m?: Pick<Mark, 'reason' | 'reasons' | 'note'>): string {
  if (!m) return '';
  const codes = reasonsOf(m).map((c) => vi.mark.codes[c]).join(', ');
  return m.note ? (codes ? `${codes}: ${m.note}` : m.note) : codes;
}

/** `students` = active students in roster order; `marks` = this session's marks. */
export function reportText(className: string, date: LocalDate, slot: Slot, students: Student[], marks: Mark[]): string {
  const by = new Map(marks.map((m) => [m.studentId, m]));
  const withReason = (s: Student) => { const r = reasonText(by.get(s.id)); return r ? `${s.name} (${r})` : s.name; };
  const pick = (...st: string[]) => students.filter((s) => st.includes(by.get(s.id)?.status ?? ''));
  const absEx = pick('abs_ex'), absUnex = pick('abs_unex'), late = pick('late_ex', 'late_unex');
  const total = students.length;
  const lines = [T.head(className, slotText(slot), dmy(date)), T.present(total - absEx.length - absUnex.length, total, !absEx.length && !absUnex.length && !late.length)];
  if (absEx.length) lines.push(`${T.absEx(absEx.length)}: ${absEx.map(withReason).join(', ')}`);
  if (absUnex.length) lines.push(`${T.absUnex(absUnex.length)}: ${absUnex.map(withReason).join(', ')}`);
  if (late.length) {
    lines.push(`${T.late(late.length)}: ${late.map((s) => {
      const m = by.get(s.id)!;
      const r = reasonText(m);
      return `${s.name}${m.time ? ` ${m.time}` : ''} (${[m.status === 'late_ex' ? T.lateKind.ex : T.lateKind.unex, r].filter(Boolean).join(', ')})`;
    }).join(', ')}`);
  }
  return lines.join('\n');
}

/** "Báo cáo tuần": `days` = Monday..Saturday. Per counted buổi: sĩ số; holiday days say so; then each student's absences with P/K, then totals.
 *  `sessions` / `marks` may hold anything of that week; only the counted buổi's marks are read (lib/mainSession). */
export function weekReportText(className: string, days: LocalDate[], students: Student[], sessions: Session[], marks: Mark[], mainSlot: 'S' | 'C'): string {
  const head = T.week.head(className, dm(days[0]!), dmy(days[days.length - 1]!));
  const counted = new Map(countedSessions(sessions, mainSlot).map((s) => [s.date, s]));
  const off = new Set(sessions.filter((s) => s.status === 'holiday').map((s) => s.date));
  const known = new Set(students.map((s) => s.id));
  const wd = (d: LocalDate) => T.week.wd[new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))).getDay()]!;
  const lines: string[] = [];
  const per = new Map<string, string[]>();
  let ex = 0, unex = 0, lateN = 0;
  for (const d of days) {
    const s = counted.get(d);
    if (!s && !off.has(d)) continue;
    if (!s) { lines.push(T.week.day(wd(d), dm(d), T.week.holiday)); continue; }
    const ms = marks.filter((m) => m.sessionId === s.id && known.has(m.studentId));
    const away = ms.filter((m) => isAbsent(m.status)).length;
    lines.push(T.week.day(wd(d), dm(d), T.week.attend(students.length - away, students.length)));
    for (const m of ms) {
      if (!isAbsent(m.status) && !isLate(m.status)) continue;
      const r = reasonText(m);
      const kind = isAbsent(m.status) ? (m.status === 'abs_ex' ? 'P' : 'K') : `${T.lateKind.short}${m.time ? ` ${m.time}` : ''}`;
      if (m.status === 'abs_ex') ex++; else if (m.status === 'abs_unex') unex++; else lateN++;
      per.set(m.studentId, [...(per.get(m.studentId) ?? []), `${wd(d)} ${kind}${r ? ` (${r})` : ''}`]);
    }
  }
  if (!lines.length) return `${head}\n${T.week.empty}`;
  if (!per.size) return [head, ...lines, T.week.none].join('\n');
  const list = students.filter((s) => per.has(s.id)).map((s) => T.week.entry(s.name, per.get(s.id)!.join(', ')));
  return [head, ...lines, `${T.week.absList}:`, ...list, T.week.totals(ex, unex, lateN)].join('\n');
}
