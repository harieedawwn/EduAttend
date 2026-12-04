import { sha256Hex } from './crypto';
import { clientMajor, E } from './http';
import type { Ctx, Me, Role } from './types';

const TOUCH_EVERY_MS = 5 * 60_000;

/** Bearer token → member. Checks revocation on every request; optionally pins the class. */
export async function authenticate(c: Ctx, classId?: string): Promise<Me> {
  const m = /^Bearer ([A-Za-z0-9_-]{20,64})$/.exec(c.req.headers.get('Authorization') ?? '');
  if (!m) throw E.unauthorized();
  const row = await c.env.DB.prepare(
    `SELECT m.id, m.class_id, m.name, m.role, m.grp, m.student_id, m.last_seen_at, m.revoked_at, c.enc, c.migrating
     FROM members m LEFT JOIN classes c ON c.id = m.class_id WHERE m.token_hash = ?`,
  ).bind(await sha256Hex(m[1])).first<Record<string, unknown>>();
  if (!row) throw E.unauthorized();
  if (row.revoked_at != null) throw E.revoked();
  if (classId && row.class_id !== classId) throw E.forbidden();
  if (row.enc && clientMajor(c.req) < 2) throw E.upgrade(); // a 1.x app would write plain names into an encrypted class
  if (row.last_seen_at == null || c.now - (row.last_seen_at as number) > TOUCH_EVERY_MS) {
    await c.env.DB.prepare('UPDATE members SET last_seen_at = ? WHERE id = ?').bind(c.now, row.id).run();
  }
  return {
    id: row.id as string, classId: row.class_id as string, name: row.name as string,
    role: row.role as Role, group: (row.grp as number | null) ?? null, studentId: (row.student_id as string | null) ?? null,
    enc: !!row.enc, migrating: !!row.migrating,
  };
}

export function requireOwner(me: Me): void {
  if (me.role !== 'owner') throw E.forbidden();
}
