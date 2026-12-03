// "Sao chép báo cáo" text (product.md §6). Pure; lines with zero count are omitted.
import { vi } from '../../constants/vi';
import type { LocalDate, Mark, Slot, Student } from '../../types/attendance';

const T = vi.report.text;

export function slotText(slot: Slot): string {
  return slot === 'S' || slot === 'C' ? T.slot[slot] : T.slot.T(Number(slot.slice(1)));
}

const dmy = (d: LocalDate) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** `students` = active students in roster order; `marks` = this session's marks. */
export function reportText(className: string, date: LocalDate, slot: Slot, students: Student[], marks: Mark[]): string {
  const by = new Map(marks.map((m) => [m.studentId, m]));
  const withReason = (s: Student) => { const r = by.get(s.id)?.reason; return r ? `${s.name} (${vi.mark.reasons[r]})` : s.name; };
  const pick = (...st: string[]) => students.filter((s) => st.includes(by.get(s.id)?.status ?? ''));
  const absEx = pick('abs_ex'), absUnex = pick('abs_unex'), late = pick('late_ex', 'late_unex');
  const total = students.length;
  const lines = [T.head(className, slotText(slot), dmy(date)), T.present(total - absEx.length - absUnex.length, total, !absEx.length && !absUnex.length && !late.length)];
  if (absEx.length) lines.push(`${T.absEx(absEx.length)}: ${absEx.map(withReason).join(', ')}`);
  if (absUnex.length) lines.push(`${T.absUnex(absUnex.length)}: ${absUnex.map(withReason).join(', ')}`);
  if (late.length) {
    lines.push(`${T.late(late.length)}: ${late.map((s) => {
      const m = by.get(s.id)!;
      return `${s.name}${m.time ? ` ${m.time}` : ''} (${m.status === 'late_ex' ? T.lateKind.ex : T.lateKind.unex})`;
    }).join(', ')}`);
  }
  return lines.join('\n');
}
