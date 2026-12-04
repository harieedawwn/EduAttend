// Dexie schema, data.md §2. Database `eduattend`.
import Dexie, { type Table } from 'dexie';
import { localDate } from './ids';
import { archivedOf } from '../lib/enrolment';
import type { FailedOp, LocalClass, Mark, Member, Op, Session, Student } from '../types/attendance';

export interface MetaRow { key: string; value: unknown }

export class EduDB extends Dexie {
  classes!: Table<LocalClass, string>;
  students!: Table<Student, string>;
  members!: Table<Member, string>;
  sessions!: Table<Session, string>;
  marks!: Table<Mark, [string, string]>;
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
      outbox: 'opId, classId, createdAt',
      meta: 'key',
    });
    // v2 (bugs-1.0 #4): ops the server refused wait here until the user retries or drops them
    this.version(2).stores({ failedOps: 'opId, classId' });
    // v3 (P17, data 2.0): same tables. Local backfill only (no ops): enrolledAt = class creation date,
    // archivedAt of already-archived students = day of their last write, view 'map' → 'list'. Remote rows
    // arriving without these fields are read the same way (lib/enrolment.ts), so devices agree.
    this.version(3).stores({}).upgrade(async (tx) => {
      const days = new Map<string, string>();
      await tx.table('classes').toCollection().modify((c: LocalClass) => {
        days.set(c.id, localDate(new Date(c.createdAt)));
        if (c.settings.view === 'map') c.settings.view = 'list';
      });
      await tx.table('students').toCollection().modify((s: Student) => {
        s.enrolledAt ??= days.get(s.classId);
        if (s.archived && !s.archivedAt) s.archivedAt = archivedOf(s);
      });
    });
    // v4 (P28, 2.1): the tổ-trưởng "xong tổ" store is gone; nothing else changes
    this.version(4).stores({ groupsDone: null });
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
