// End-to-end encryption support (spec v2 §3, P18). The Worker never sees the class key K or a code:
// it stores code hashes, wrapped copies of K and `e1:` ciphertext, and checks shapes only.
import { authenticate, requireOwner } from './auth';
import { bumpSeq, SEQ } from './db';
import { isId } from './crypto';
import { E, readJson } from './http';
import type { Ctx } from './types';
import { isObj, isSealed, isText, isHlc } from './validate';

export const isHash = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
export const isWrapped = (v: unknown): v is string => typeof v === 'string' && v.length <= 200 && /^w1:[A-Za-z0-9_-]{40,}$/.test(v);
export const isPayload = (v: unknown): v is string => typeof v === 'string' && v.length <= 1200 && /^p1:[A-Za-z0-9_-]{40,}$/.test(v);
const isEcPub = (j: unknown): j is { kty: string; crv: string; x: string; y: string } =>
  isObj(j) && j.kty === 'EC' && j.crv === 'P-256' && isText(j.x, 100) && isText(j.y, 100);
const pubJson = (j: { kty: string; crv: string; x: string; y: string }) => JSON.stringify({ kty: j.kty, crv: j.crv, x: j.x, y: j.y });

/** A code made on the device: `{ hash, wrapped }` (wrapped = K under the code; required once the class is encrypted). */
export function clientCode(v: unknown, enc: boolean): { hash: string; wrapped: string | null } | null {
  if (!isObj(v) || !isHash(v.hash)) return null;
  if (v.wrapped != null && !isWrapped(v.wrapped)) return null;
  if (enc && v.wrapped == null) return null;
  return { hash: v.hash, wrapped: (v.wrapped as string) ?? null };
}

/** POST /classes/:id/me — set this member's name (ciphertext when encrypted) and/or ask for the class key. */
export async function updateMe(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  const b = await readJson(c);
  const sets: string[] = [];
  const args: unknown[] = [];
  if (b.name != null) {
    if (me.enc ? !isSealed(b.name, 400) : !isText(b.name, 60)) throw me.enc ? E.plaintext() : E.badRequest();
    sets.push('name = ?'); args.push(me.enc ? b.name : (b.name as string).trim());
  }
  if (b.keyPub != null) {
    if (!isEcPub(b.keyPub) || me.role === 'student') throw E.badRequest();
    sets.push('key_pub = ?', 'key_wrapped = NULL'); args.push(pubJson(b.keyPub));
  }
  if (!sets.length) throw E.badRequest();
  const db = c.env.DB;
  await db.batch([bumpSeq(db), db.prepare(`UPDATE members SET ${sets.join(', ')}, seq = ${SEQ} WHERE id = ?`).bind(...args, me.id)]);
  return { ok: true };
}

/** Owner device answers key requests: K wrapped to each member's ECDH key. */
export async function answerKeys(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  const b = await readJson(c);
  if (!me.enc || !Array.isArray(b.answers) || b.answers.length > 100) throw E.badRequest();
  const db = c.env.DB;
  const stmts = b.answers.map((a: unknown) => {
    if (!isObj(a) || !isId(a.memberId) || !isEcPub(a.epk) || typeof a.data !== 'string' || !/^[A-Za-z0-9_-]{40,200}$/.test(a.data)) throw E.badRequest();
    return db.prepare('UPDATE members SET key_wrapped = ? WHERE id = ? AND class_id = ? AND revoked_at IS NULL AND key_pub IS NOT NULL')
      .bind(JSON.stringify({ epk: JSON.parse(pubJson(a.epk)), data: a.data }), a.memberId, me.classId);
  });
  if (stmts.length) await db.batch(stmts);
  return { ok: true };
}

/** Pending requests (owner pull) and this member's own answer (409 need_key). */
export async function keyRequests(db: D1Database, classId: string) {
  const { results } = await db.prepare('SELECT id, key_pub FROM members WHERE class_id = ? AND key_pub IS NOT NULL AND key_wrapped IS NULL AND revoked_at IS NULL LIMIT 50')
    .bind(classId).all<{ id: string; key_pub: string }>();
  return results.map((r) => ({ memberId: r.id, pub: JSON.parse(r.key_pub) as JsonWebKey }));
}
export async function myKey(db: D1Database, memberId: string) {
  const r = await db.prepare('SELECT key_wrapped FROM members WHERE id = ?').bind(memberId).first<{ key_wrapped: string | null }>();
  return r?.key_wrapped ? JSON.parse(r.key_wrapped) : null;
}

/**
 * POST /classes/:id/encrypt/start — the owner device of a 1.1 class claims the migration with its new K.
 * Old codes cannot be re-wrapped (the device never knew them), so every unused invite/activation code and the
 * old recovery code are replaced: the device shows the new recovery code. Re-running by the same member is a no-op claim.
 */
export async function startEncrypt(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  const b = await readJson(c);
  const rec = clientCode(b.recovery, true);
  if (!rec) throw E.badRequest();
  const db = c.env.DB;
  const claim = await db.prepare('UPDATE classes SET enc = 1, enc_by = ?, migrating = 1 WHERE id = ? AND enc = 0').bind(me.id, me.classId).run();
  if (claim.meta.changes !== 1) {
    const r = await db.prepare('SELECT enc_by FROM classes WHERE id = ?').bind(me.classId).first<{ enc_by: string | null }>();
    if (r?.enc_by !== me.id) throw Object.assign(E.alreadyEncrypted(), { extra: { by: r?.enc_by ?? null } });
  }
  await db.batch([
    db.prepare("DELETE FROM codes WHERE class_id = ? AND (kind = 'recovery' OR used_at IS NULL)").bind(me.classId),
    db.prepare("INSERT INTO codes (code_hash, kind, class_id, role, created_by, wrapped) VALUES (?, 'recovery', ?, 'owner', ?, ?)")
      .bind(rec.hash, me.classId, me.id, rec.wrapped),
  ]);
  return { ok: true };
}

const MAX_ROWS = 300;

/** POST /classes/:id/encrypt — encrypted copies of 1.1 rows. A row changed since the device read it (hlc differs) is skipped and counted. */
export async function encryptRows(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  if (!me.enc) throw E.badRequest();
  const b = await readJson(c);
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const students = list(b.students), members = list(b.members), marks = list(b.marks);
  if (students.length + members.length + marks.length > MAX_ROWS) throw E.badRequest();
  const db = c.env.DB;
  const id = me.classId;
  const stmts: D1PreparedStatement[] = [];
  if (b.cls != null) {
    if (!isObj(b.cls) || !isSealed(b.cls.name) || !isHlc(b.cls.hlc)) throw E.badRequest();
    stmts.push(db.prepare(`UPDATE classes SET name = ?, seq = ${SEQ} WHERE id = ? AND hlc = ?`).bind(b.cls.name, id, b.cls.hlc));
  }
  for (const s of students) {
    if (!isObj(s) || !isId(s.id) || !isSealed(s.name) || !isHlc(s.hlc)) throw E.badRequest();
    stmts.push(db.prepare(`UPDATE students SET name = ?, seq = ${SEQ} WHERE id = ? AND class_id = ? AND hlc = ?`).bind(s.name, s.id, id, s.hlc));
  }
  for (const m of members) {
    if (!isObj(m) || !isId(m.id) || !isSealed(m.name, 400)) throw E.badRequest();
    stmts.push(db.prepare(`UPDATE members SET name = ?, seq = ${SEQ} WHERE id = ? AND class_id = ? AND name NOT LIKE 'e1:%'`).bind(m.name, m.id, id));
  }
  for (const m of marks) {
    if (!isObj(m) || typeof m.sessionId !== 'string' || !m.sessionId.startsWith(id + ':') || !isId(m.studentId) || !isHlc(m.hlc)) throw E.badRequest();
    if ((m.reasons != null && !isSealed(m.reasons, 400)) || (m.note != null && !isSealed(m.note, 400))) throw E.badRequest();
    stmts.push(db.prepare(`UPDATE marks SET reasons = ?, note = ?, reason = NULL, seq = ${SEQ} WHERE session_id = ? AND student_id = ? AND class_id = ? AND hlc = ?`)
      .bind(m.reasons ?? null, m.note ?? null, m.sessionId, m.studentId, id, m.hlc));
  }
  if (stmts.length) await db.batch([bumpSeq(db), ...stmts]);
  const left = await db.prepare(
    `SELECT (SELECT COUNT(*) FROM classes WHERE id = ?1 AND name NOT LIKE 'e1:%')
       + (SELECT COUNT(*) FROM students WHERE class_id = ?1 AND name NOT LIKE 'e1:%')
       + (SELECT COUNT(*) FROM members WHERE class_id = ?1 AND name <> '' AND name NOT LIKE 'e1:%')
       + (SELECT COUNT(*) FROM marks WHERE class_id = ?1 AND (reason IS NOT NULL OR (reasons IS NOT NULL AND reasons NOT LIKE 'e1:%')
            OR (note IS NOT NULL AND note NOT LIKE 'e1:%'))) AS n`,
  ).bind(id).first<{ n: number }>();
  const remaining = left?.n ?? 0;
  if (remaining === 0) await db.prepare('UPDATE classes SET migrating = 0 WHERE id = ?').bind(id).run();
  return { remaining };
}
