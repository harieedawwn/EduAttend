import type { Op } from '../../src/types/attendance';
import { bumpSeq, SEQ } from './db';
import {
  isObj, parseClassPatch, parseGroupDone, parseMark, parseSession, parseStudent,
} from './validate';
import type { Me } from './types';

const NOT_SEEN = 'WHERE NOT EXISTS (SELECT 1 FROM seen_ops WHERE id = ?)';

export type Built = { stmts: D1PreparedStatement[] } | { reject: string };
const rej = (reason: string): Built => ({ reject: reason });

/** Group id of every student of the class; owner `student` ops are overlaid as they are accepted. */
export type Known = Map<string, number>;

export async function loadKnown(db: D1Database, classId: string): Promise<Known> {
  const { results } = await db.prepare('SELECT id, grp FROM students WHERE class_id = ?').bind(classId).all<{ id: string; grp: number }>();
  return new Map(results.map((r) => [r.id, r.grp]));
}

const staff = (me: Me) => me.role === 'owner' || me.role === 'class';

/** Validate one op against §6 and turn it into LWW upsert statements (no per-row queries). */
export function buildOp(db: D1Database, me: Me, classId: string, raw: unknown, known: Known): Built {
  if (!isObj(raw) || typeof raw.opId !== 'string' || raw.opId.length < 8 || raw.opId.length > 64) return rej('bad_op');
  if (raw.classId !== classId) return rej('class_mismatch');
  const op = raw as unknown as Op;
  const id = op.opId;
  switch (op.kind) {
    case 'mark': {
      const p = parseMark(op.mark, classId);
      if ('err' in p) return rej(p.err);
      const m = p.ok;
      const grp = known.get(m.studentId);
      if (grp === undefined) return rej('unknown_student');
      if (!(staff(me) || (me.role === 'group' && grp === me.group))) return rej('forbidden');
      return { stmts: [db.prepare(
        `INSERT INTO marks (session_id, student_id, class_id, status, time, reason, "by", source, hlc, seq)
         SELECT ?,?,?,?,?,?,?,?,?, ${SEQ} ${NOT_SEEN}
         ON CONFLICT(session_id, student_id) DO UPDATE SET status=excluded.status, time=excluded.time,
           reason=excluded.reason, "by"=excluded."by", source=excluded.source, hlc=excluded.hlc, seq=excluded.seq
         WHERE excluded.hlc > marks.hlc AND marks.class_id = excluded.class_id`,
      ).bind(m.sessionId, m.studentId, classId, m.status, m.time, m.reason, me.id, m.source, m.hlc, id), seen(db, id)] };
    }
    case 'session': {
      const p = parseSession(op.session, classId);
      if ('err' in p) return rej(p.err);
      const s = p.ok;
      const canUpdate = staff(me);
      // A tổ trưởng may open a session that doesn't exist yet, but never change one (no close/reopen).
      if (!canUpdate && !(me.role === 'group' && s.status === 'open')) return rej('forbidden');
      const conflict = canUpdate
        ? `ON CONFLICT(id) DO UPDATE SET mode=excluded.mode, status=excluded.status, closed_at=excluded.closed_at,
             closed_by=excluded.closed_by, hlc=excluded.hlc, seq=excluded.seq
           WHERE excluded.hlc > sessions.hlc AND sessions.class_id = excluded.class_id`
        : 'ON CONFLICT(id) DO NOTHING';
      return { stmts: [db.prepare(
        `INSERT INTO sessions (id, class_id, date, slot, mode, status, closed_at, closed_by, hlc, seq)
         SELECT ?,?,?,?,?,?,?,?,?, ${SEQ} ${NOT_SEEN} ${conflict}`,
      ).bind(s.id, classId, s.date, s.slot, s.mode, s.status, s.status === 'closed' ? (s.closedAt ?? Date.now()) : null,
        s.status === 'closed' ? me.id : null, s.hlc, id), seen(db, id)] };
    }
    case 'groupDone': {
      const p = parseGroupDone(op.groupDone, classId);
      if ('err' in p) return rej(p.err);
      const g = p.ok;
      if (!(staff(me) || (me.role === 'group' && g.group === me.group))) return rej('forbidden');
      return { stmts: [db.prepare(
        `INSERT INTO groups_done (session_id, grp, class_id, done, "by", at, hlc, seq)
         SELECT ?,?,?,?,?,?,?, ${SEQ} ${NOT_SEEN}
         ON CONFLICT(session_id, grp) DO UPDATE SET done=excluded.done, "by"=excluded."by", at=excluded.at,
           hlc=excluded.hlc, seq=excluded.seq
         WHERE excluded.hlc > groups_done.hlc AND groups_done.class_id = excluded.class_id`,
      ).bind(g.sessionId, g.group, classId, g.done ? 1 : 0, me.id, g.at, g.hlc, id), seen(db, id)] };
    }
    case 'student': {
      if (me.role !== 'owner') return rej('forbidden');
      const p = parseStudent(op.student, classId);
      if ('err' in p) return rej(p.err);
      const s = p.ok;
      known.set(s.id, s.group);
      // device_pub / device_jkt are server-owned (set by /join, cleared by reset-device): never touched here.
      return { stmts: [db.prepare(
        `INSERT INTO students (id, class_id, name, grp, ord, seat, role_tag, archived, card_token, hlc, seq)
         SELECT ?,?,?,?,?,?,?,?,?,?, ${SEQ} ${NOT_SEEN}
         ON CONFLICT(id) DO UPDATE SET name=excluded.name, grp=excluded.grp, ord=excluded.ord, seat=excluded.seat,
           role_tag=excluded.role_tag, archived=excluded.archived, card_token=excluded.card_token,
           hlc=excluded.hlc, seq=excluded.seq
         WHERE excluded.hlc > students.hlc AND students.class_id = excluded.class_id`,
      ).bind(s.id, classId, s.name, s.group, s.order, s.seat, s.roleTag, s.archived ? 1 : 0, s.cardToken, s.hlc, id), seen(db, id)] };
    }
    case 'class': {
      if (me.role !== 'owner') return rej('forbidden');
      const p = parseClassPatch(op.cls, classId);
      if ('err' in p) return rej(p.err);
      const c = p.ok;
      return { stmts: [db.prepare(
        `UPDATE classes SET name = ?, settings = ?, hlc = ?, seq = ${SEQ}
         WHERE id = ? AND hlc < ? AND NOT EXISTS (SELECT 1 FROM seen_ops WHERE id = ?)`,
      ).bind(c.name, c.settings, c.hlc, classId, c.hlc, id), seen(db, id)] };
    }
    default:
      return rej('bad_op');
  }
}

const seen = (db: D1Database, id: string) => db.prepare('INSERT OR IGNORE INTO seen_ops (id, at) VALUES (?, ?)').bind(id, Date.now());

export { bumpSeq };
