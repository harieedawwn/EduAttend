import { vi } from '../../constants/vi';
import { db } from '../../db/schema';
import { localDate } from '../../db/ids';
import { countedSessions, isHalfDay } from '../../lib/mainSession';
import { isAbsent } from '../../types/attendance';

/** Today's line (bugs-1.0 #16): the counted buổi (see lib/mainSession), sessions taken in the removed scan mode (≤2.0) count only explicit present/late. */
export async function todayLine(classId: string, total: number, date = localDate()) {
  const cls = await db.classes.get(classId);
  const today = await db.sessions.where('[classId+date]').equals([classId, date]).toArray();
  const main = cls?.settings.mainSlot ?? 'S';
  const half = today.filter(isHalfDay);
  const sess = countedSessions(today, main)[0] ?? half.find((s) => s.slot === main) ?? half[0] ?? today[0];
  if (today.some((s) => s.status === 'holiday')) return vi.session.holidayLine; // a holiday is never "chưa điểm danh"
  if (!sess) return vi.session.notTaken;
  const marks = await db.marks.where('sessionId').equals(sess.id).toArray();
  const here = (sess.mode as string) === 'scan' ? marks.filter((m) => !isAbsent(m.status)).length /* old data only */ : total - marks.filter((m) => isAbsent(m.status)).length;
  const at = sess.closedAt ? new Date(sess.closedAt) : undefined;
  const hhmm = at ? `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}` : undefined;
  return vi.session.homeCard(here, total, hhmm);
}

