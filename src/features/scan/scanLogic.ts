// What a decoded string means for this session (qr.md §4). Pure: the screen does the marking, sound and toast.
import { verifyPayload, type Fail } from '../../lib/qr-crypto';
import type { Mark, Student } from '../../types/attendance';
import { isAbsent } from '../../types/attendance';

export const REPEAT_IGNORE_MS = 3000;

export type Outcome =
  | { kind: 'ok'; student: Student; source: 'scan' | 'card' }
  | { kind: 'again'; student: Student }
  | { kind: 'err'; reason: Fail }
  | { kind: 'ignored' };

export interface ScanCtx {
  classId: string;
  students: Map<string, Student>;
  marks: Map<string, Mark>;
  /** raw payload → last time seen; the camera sees one code many times */
  recent: Map<string, number>;
  now: number;
}

export async function judge(raw: string, c: ScanCtx): Promise<Outcome> {
  const seen = c.recent.get(raw);
  if (seen !== undefined && c.now - seen < REPEAT_IGNORE_MS) return { kind: 'ignored' };
  c.recent.set(raw, c.now);
  for (const [k, t] of c.recent) if (c.now - t > 60_000) c.recent.delete(k); // keep the map small
  const v = await verifyPayload(raw, c.classId, c.students, c.now);
  if (!v.ok) return { kind: 'err', reason: v.reason };
  const student = c.students.get(v.studentId)!;
  const m = c.marks.get(student.id);
  if (m && !isAbsent(m.status)) return { kind: 'again', student };
  return { kind: 'ok', student, source: v.source };
}
