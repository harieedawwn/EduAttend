// Loads one week of a class and builds the "Báo cáo tuần" text (copyText.weekReportText stays pure).
import { db } from '../../db/schema';
import { weekOf } from '../../lib/schoolDays';
import { weekReportText } from '../report/copyText';
import type { LocalClass, LocalDate, Student } from '../../types/attendance';

export async function loadWeekReport(cls: LocalClass, date: LocalDate, students: Student[]): Promise<string> {
  const days = weekOf(date);
  const first = days[0]!, last = days[days.length - 1]!;
  const sessions = (await db.sessions.where('classId').equals(cls.id).toArray()).filter((s) => s.date >= first && s.date <= last);
  const marks = await db.marks.where('[classId+date]').between([cls.id, first], [cls.id, last], true, true).toArray();
  return weekReportText(cls.name, days, students, sessions, marks, cls.settings.mainSlot);
}
