// The only place that writes data (CLAUDE.md). Each action writes the row with a fresh HLC AND appends an Op
// to the outbox in one transaction. Skeleton: later phases add the rest (closeSession, upsertStudent, …).
import { db, getMeta, setMeta } from './schema';
import { newId } from './ids';
import { Hlc, type HlcState } from '../sync/hlc';
import type { Mark, MarkSource, MarkStatus, Reason, HHmm } from '../types/attendance';

let clock: Hlc | null = null;

async function getClock(): Promise<Hlc> {
  if (clock) return clock;
  let deviceId = await getMeta<string>('deviceId', '');
  if (!deviceId) { deviceId = newId(); await setMeta('deviceId', deviceId); }
  clock = new Hlc(deviceId, await getMeta<HlcState>('hlc', { ms: 0, counter: 0 }));
  return clock;
}

/** test helper */
export function resetClock() { clock = null; }

export interface SetMarkInput {
  sessionId: string; studentId: string; classId: string; date: string;
  status: MarkStatus; time?: HHmm; reason?: Reason; by?: string; source?: MarkSource;
}

export async function setMark(i: SetMarkInput): Promise<Mark> {
  const c = await getClock();
  return db.transaction('rw', db.marks, db.outbox, db.meta, async () => {
    const mark: Mark = {
      sessionId: i.sessionId, studentId: i.studentId, classId: i.classId, date: i.date,
      status: i.status, by: i.by ?? 'local', source: i.source ?? 'tap', hlc: c.tick(),
      ...(i.time ? { time: i.time } : {}), ...(i.reason ? { reason: i.reason } : {}),
    };
    await db.marks.put(mark);
    await db.outbox.add({ opId: crypto.randomUUID(), classId: i.classId, createdAt: Date.now(), kind: 'mark', mark });
    await setMeta('hlc', c.state);
    return mark;
  });
}
