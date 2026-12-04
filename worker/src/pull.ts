import type { SyncResponse } from '../../src/types/attendance';
import { toClass, toMark, toMember, toSession, toStudent } from './mapping';
import type { Me } from './types';

const LIMIT = 500;
type Row = Record<string, unknown>;
type Pulled = Omit<SyncResponse, 'rejected'>;

/**
 * Rows of the caller's class with seq > cursor, in one D1 round trip.
 * Only owner/class get `members`. When a table hits LIMIT the cursor stops just before its last
 * seq (that whole seq group is re-sent next time) so no row is skipped; rows are idempotent.
 */
export async function pull(db: D1Database, me: Me, cursor: number): Promise<Pulled> {
  const c = me.classId;
  const empty = db.prepare('SELECT 1 WHERE 0');
  const staffMembers = me.role === 'owner' || me.role === 'class';
  const last = (t: string, cols: string) => db.prepare(`SELECT ${cols} FROM ${t} WHERE class_id = ? AND seq > ? ORDER BY seq LIMIT ${LIMIT}`).bind(c, cursor);

  const res = await db.batch<Row>([
    db.prepare('SELECT id, name, settings, created_at, hlc, seq FROM classes WHERE id = ? AND seq > ?').bind(c, cursor),
    last('students', 'id, class_id, name, grp, ord, seat, role_tag, archived, enrolled_at, archived_at, hlc, seq'),
    staffMembers ? last('members', 'id, class_id, name, role, created_at, last_seen_at, revoked_at, seq') : empty,
    last('sessions', 'id, class_id, date, slot, mode, status, closed_at, closed_by, hlc, seq'),
    last('marks', 'session_id, student_id, class_id, status, time, reason, reasons, note, "by", source, hlc, seq'),
  ]);
  const [cls, students, members, sessions, marks] = res.map((r) => r.results ?? []);

  const lists = [students, members, sessions, marks];
  const truncated = lists.filter((l) => l.length >= LIMIT);
  let next = cursor;
  let more = false;
  if (truncated.length) {
    more = true;
    const cut = Math.min(...truncated.map((l) => l[l.length - 1].seq as number));
    next = cut - 1 > cursor ? cut - 1 : cut;
  } else {
    for (const l of [cls, ...lists]) for (const r of l) next = Math.max(next, r.seq as number);
  }
  const upto = (l: Row[]) => l.filter((r) => (r.seq as number) <= next);

  return {
    cursor: next,
    more,
    ...(upto(cls)[0] ? { cls: toClass(upto(cls)[0]) } : {}),
    students: upto(students).map(toStudent),
    members: upto(members).map(toMember),
    sessions: upto(sessions).map(toSession),
    marks: upto(marks).map(toMark),
    groupsDone: [], // removed in 2.1; the field stays until the client type drops it (P28)
  };
}
