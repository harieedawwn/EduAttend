// Everything the session screen reads, as live queries over IndexedDB (updates arrive by liveQuery; P06 adds remote).
import { useMemo } from 'react';
import { db } from '../../db/schema';
import { sessionId } from '../../db/ids';
import { useLive } from '../home/useClasses';
import { attention, yearStartOf, type Flag } from '../../lib/attention';
import { shortNames } from '../../lib/text';
import type { GroupDone, LocalClass, Mark, Session, Slot, Student } from '../../types/attendance';

export interface CheckinData {
  cls: LocalClass;
  students: Student[]; // active, roster order
  short: Map<string, string>;
  session?: Session;
  marks: Map<string, Mark>; // includes explicit `present`
  groupsDone: Map<number, GroupDone>;
  flags: Map<string, Flag[]>;
}

export function useCheckin(classId: string, date: string, slot: Slot): CheckinData | undefined | null {
  const sid = sessionId(classId, date, slot);
  const cls = useLive(async () => (await db.classes.get(classId)) ?? null, [classId]);
  const students = useLive(async () => (await db.students.where('classId').equals(classId).toArray()).filter((s) => !s.archived).sort((a, b) => a.order - b.order), [classId]);
  const session = useLive(async () => (await db.sessions.get(sid)) ?? null, [sid]);
  const marks = useLive(() => db.marks.where('sessionId').equals(sid).toArray(), [sid]);
  const done = useLive(() => db.groupsDone.where('sessionId').equals(sid).toArray(), [sid]);
  const history = useLive(async () => {
    const c = await db.classes.get(classId);
    if (!c) return null;
    const from = yearStartOf(date, c.settings.schoolYearStart);
    const sessions = (await db.sessions.where('classId').equals(classId).toArray()).filter((s) => s.status === 'closed' && s.date >= from);
    const ms = await db.marks.where('[classId+date]').between([classId, from], [classId, date], true, true).toArray();
    return { sessions, marks: ms as Mark[] };
  }, [classId, date]);

  const short = useMemo(() => {
    const list = students ?? [];
    const names = shortNames(list.map((s) => s.name));
    return new Map(list.map((s, i) => [s.id, names[i]!]));
  }, [students]);

  const flags = useMemo(() => {
    if (!cls || !history) return new Map<string, Flag[]>();
    const { level, schoolYearStart, mainSlot } = cls.settings;
    return attention({ ...history, level, today: date, schoolYearStart, mainSlot });
  }, [cls, history, date]);

  const markMap = useMemo(() => new Map((marks ?? []).map((m) => [m.studentId, m])), [marks]);
  const doneMap = useMemo(() => new Map((done ?? []).filter((g) => g.done).map((g) => [g.group, g])), [done]);

  if (cls === null) return null;
  if (!cls || !students || session === undefined || !marks || !done) return undefined;
  return {
    cls, students, short, flags,
    session: session ?? undefined,
    marks: markMap, groupsDone: doneMap,
  };
}

/** Default slot from the clock: before 12:00 → S, else C. */
export const slotNow = (d = new Date()): Slot => (d.getHours() < 12 ? 'S' : 'C');
