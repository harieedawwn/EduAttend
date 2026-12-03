import { sha256Hex } from './crypto';
import { E } from './http';
import type { Ctx, Me, Role } from './types';

const TOUCH_EVERY_MS = 5 * 60_000;

/** Bearer token → member. Checks revocation on every request; optionally pins the class. */
export async function authenticate(c: Ctx, classId?: string): Promise<Me> {
  const m = /^Bearer ([A-Za-z0-9_-]{20,64})$/.exec(c.req.headers.get('Authorization') ?? '');
  if (!m) throw E.unauthorized();
  const row = await c.env.DB.prepare(
    'SELECT id, class_id, name, role, grp, student_id, last_seen_at, revoked_at FROM members WHERE token_hash = ?',
  ).bind(await sha256Hex(m[1])).first<Record<string, unknown>>();
  if (!row) throw E.unauthorized();
  if (row.revoked_at != null) throw E.revoked();
  if (classId && row.class_id !== classId) throw E.forbidden();
  if (row.last_seen_at == null || c.now - (row.last_seen_at as number) > TOUCH_EVERY_MS) {
    await c.env.DB.prepare('UPDATE members SET last_seen_at = ? WHERE id = ?').bind(c.now, row.id).run();
  }
  return {
    id: row.id as string, classId: row.class_id as string, name: row.name as string,
    role: row.role as Role, group: (row.grp as number | null) ?? null, studentId: (row.student_id as string | null) ?? null,
  };
}

export function requireOwner(me: Me): void {
  if (me.role !== 'owner') throw E.forbidden();
}
