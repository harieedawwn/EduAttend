import { authenticate } from './auth';
import { bumpSeq, isConstraintError } from './db';
import { E, readJson } from './http';
import { buildOp, loadKnown } from './ops';
import { pull } from './pull';
import type { Ctx } from './types';
import { isInt } from './validate';

const MAX_OPS = 40;
const SEEN_TTL_MS = 14 * 86_400_000;

export async function syncRoute(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  const body = await readJson(c);
  const cursor = body.cursor ?? 0;
  if (!isInt(cursor, 0, Number.MAX_SAFE_INTEGER) || !Array.isArray(body.ops)) throw E.badRequest();
  if (body.ops.length > MAX_OPS) throw E.tooMany();

  const db = c.env.DB;
  const rejected: { opId: string; reason: string }[] = [];
  const stmts: D1PreparedStatement[] = [];

  if (body.ops.length) {
    const known = me.role === 'student' ? new Map<string, number>() : await loadKnown(db, me.classId);
    for (const raw of body.ops) {
      const opId = typeof raw?.opId === 'string' ? raw.opId : '';
      const r = me.role === 'student' ? { reject: 'forbidden' } : buildOp(db, me, me.classId, raw, known);
      if ('reject' in r) rejected.push({ opId, reason: r.reject });
      else stmts.push(...r.stmts);
    }
    if (stmts.length) {
      // Occasional housekeeping, folded into the same batch.
      if (Math.random() < 0.02) stmts.push(db.prepare('DELETE FROM seen_ops WHERE at < ?').bind(c.now - SEEN_TTL_MS));
      try { await db.batch([bumpSeq(db), ...stmts]); } catch (e) {
        if (isConstraintError(e)) throw E.badRequest(); // e.g. student id already used by another class
        throw e;
      }
    }
  }
  return { ...(await pull(db, me, cursor)), rejected };
}
