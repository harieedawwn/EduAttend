import { authenticate } from './auth';
import { bumpSeq, isConstraintError } from './db';
import { E, readJson } from './http';
import { buildOp, loadKnown } from './ops';
import { keyRequests, myKey } from './keys';
import { pull } from './pull';
import type { Ctx } from './types';
import { isInt } from './validate';

const MAX_OPS = 40;

export async function syncRoute(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  const body = await readJson(c);
  const cursor = body.cursor ?? 0;
  if (!isInt(cursor, 0, Number.MAX_SAFE_INTEGER) || !Array.isArray(body.ops)) throw E.badRequest();
  if (body.ops.length > MAX_OPS) throw E.tooMany();

  const db = c.env.DB;
  // P18: staff of an encrypted class must hold K, or they would write plain names and read nothing.
  // The answer carries this member's wrapped copy when the owner device has made one.
  if (me.enc && me.role !== 'student' && body.hasKey !== true) {
    throw Object.assign(E.needKey(), { extra: { myKey: await myKey(db, me.id) } });
  }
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
      try { await db.batch([bumpSeq(db), ...stmts]); } catch (e) {
        if (isConstraintError(e)) throw E.badRequest(); // e.g. student id already used by another class
        throw e;
      }
    }
  }
  const keys = me.enc && me.role === 'owner' ? { migrating: me.migrating, keyRequests: await keyRequests(db, me.classId) } : {};
  return { ...(await pull(db, me, cursor)), rejected, enc: me.enc, ...keys };
}
