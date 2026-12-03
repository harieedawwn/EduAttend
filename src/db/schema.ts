// Dexie schema, data.md §2. Database `eduattend`, version 1.
import Dexie, { type Table } from 'dexie';
import type { FailedOp, GroupDone, LocalClass, Mark, Member, Op, Session, Student } from '../types/attendance';

export interface MetaRow { key: string; value: unknown }

export class EduDB extends Dexie {
  classes!: Table<LocalClass, string>;
  students!: Table<Student, string>;
  members!: Table<Member, string>;
  sessions!: Table<Session, string>;
  marks!: Table<Mark, [string, string]>;
  groupsDone!: Table<GroupDone, [string, number]>;
  outbox!: Table<Op, string>;
  failedOps!: Table<FailedOp, string>;
  meta!: Table<MetaRow, string>;

  constructor(name = 'eduattend') {
    super(name);
    this.version(1).stores({
      classes: 'id',
      students: 'id, classId, [classId+group]',
      members: 'id, classId',
      sessions: 'id, classId, [classId+date]',
      marks: '[sessionId+studentId], sessionId, [classId+date], studentId',
      groupsDone: '[sessionId+group], sessionId',
      outbox: 'opId, classId, createdAt',
      meta: 'key',
    });
    // v2 (bugs-1.0 #4): ops the server refused wait here until the user retries or drops them
    this.version(2).stores({ failedOps: 'opId, classId' });
  }
}

/** `let` so tests can run two clients in one process (swapDb); app code never reassigns it. */
export let db = new EduDB();
export const swapDb = (next: EduDB) => { db = next; };

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await db.meta.get(key);
  return row ? (row.value as T) : fallback;
}
export const setMeta = (key: string, value: unknown) => db.meta.put({ key, value });
