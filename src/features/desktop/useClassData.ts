// Everything the desktop pages read for one class, live.
import { db } from '../../db/schema';
import { useLive } from '../home/useClasses';

export function useClassData(classId: string) {
  return useLive(async () => {
    const [cls, students, sessions, marks, members] = await Promise.all([
      db.classes.get(classId),
      db.students.where('classId').equals(classId).sortBy('order'),
      db.sessions.where('classId').equals(classId).toArray(),
      db.marks.where('[classId+date]').between([classId, ''], [classId, '￿']).toArray(),
      db.members.where('classId').equals(classId).toArray(),
    ]);
    return cls ? { cls, students, sessions, marks, members } : null;
  }, [classId]);
}
export type ClassData = NonNullable<ReturnType<typeof useClassData>>;
