import { bumpSeq, isConstraintError, SEQ } from './db';
import { hashCode, isId, jwkThumbprint, newId, newToken, sha256Hex } from './crypto';
import { clientMajor, E, readJson } from './http';
import { pull } from './pull';
import type { Ctx, Me, Role } from './types';
import { isPublicJwk, isText } from './validate';

interface CodeRow { kind: string; class_id: string; role: Role; grp: number | null; student_id: string | null; expires_at: number | null; used_at: number | null; wrapped: string | null; enc: number }

export async function join(c: Ctx) {
  const b = await readJson(c);
  // P18: a 2.0 device joins without a name (it sets an encrypted one with POST /classes/:id/me once it has the key)
  if (typeof b.code !== 'string' || !(b.name == null || b.name === '' || isText(b.name, 60))) throw E.badRequest();
  const db = c.env.DB;
  const hash = await hashCode(b.code);
  const row = await db.prepare(`SELECT k.kind, k.class_id, k.role, k.grp, k.student_id, k.expires_at, k.used_at, k.wrapped, c.enc
     FROM codes k JOIN classes c ON c.id = k.class_id WHERE k.code_hash = ? AND k.kind IN ('invite', 'activation')`)
    .bind(hash).first<CodeRow>();
  if (!row || row.used_at != null || (row.expires_at != null && row.expires_at < c.now)) throw E.invalidCode();
  if (row.enc && clientMajor(c.req) < 2) throw E.upgrade();
  // an encrypted class never stores a plain name; a 1.x-style name is dropped there
  const name = row.enc || typeof b.name !== 'string' ? '' : b.name.trim();

  let devicePub: string | null = null;
  let jkt: string | null = null;
  if (row.kind === 'activation') {
    if (!isPublicJwk(b.devicePub) || !row.student_id || !isId(row.student_id)) throw E.badRequest();
    const { crv, kty, x, y } = b.devicePub;
    devicePub = JSON.stringify({ crv, kty, x, y });
    jkt = await jwkThumbprint({ crv, kty, x, y });
    const st = await db.prepare('SELECT device_jkt FROM students WHERE id = ? AND class_id = ?').bind(row.student_id, row.class_id).first<{ device_jkt: string | null }>();
    if (!st) throw E.invalidCode();
    if (st.device_jkt) throw E.alreadyActivated();
  }

  // Claim the one-use code first; a lost race changes 0 rows.
  // The wrapped key / payload leaves with this answer and is erased: a used code unlocks nothing later.
  const claim = await db.prepare('UPDATE codes SET used_at = ?, wrapped = NULL WHERE code_hash = ? AND used_at IS NULL').bind(c.now, hash).run();
  if (claim.meta.changes !== 1) throw E.invalidCode();

  const memberId = newId();
  const token = newToken();
  const hlc = `${c.now.toString(36).padStart(9, '0')}.000.server`;
  try {
    await db.batch([
      bumpSeq(db),
      ...(devicePub
        ? [db.prepare(`UPDATE students SET device_pub = ?, device_jkt = ?, hlc = CASE WHEN ? > hlc THEN ? ELSE hlc END, seq = ${SEQ} WHERE id = ? AND class_id = ?`)
          .bind(devicePub, jkt, hlc, hlc, row.student_id, row.class_id)]
        : []),
      db.prepare(`INSERT INTO members (id, class_id, name, role, grp, student_id, token_hash, created_at, seq) VALUES (?,?,?,?,?,?,?,?, ${SEQ})`)
        .bind(memberId, row.class_id, name, row.role, row.grp, row.student_id, await sha256Hex(token), c.now),
    ]);
  } catch (e) {
    await db.prepare('UPDATE codes SET used_at = NULL, wrapped = ? WHERE code_hash = ?').bind(row.wrapped, hash).run(); // let them retry
    if (isConstraintError(e)) throw E.deviceTaken();
    throw e;
  }
  const me: Me = { id: memberId, classId: row.class_id, name, role: row.role, group: row.grp, studentId: row.student_id, enc: !!row.enc, migrating: false };
  return {
    classId: row.class_id, token, memberId, role: row.role, enc: !!row.enc,
    ...(row.wrapped ? { [row.kind === 'activation' ? 'payload' : 'wrapped']: row.wrapped } : {}),
    ...(row.grp != null ? { group: row.grp } : {}),
    ...(row.student_id ? { studentId: row.student_id } : {}),
    ...(await pull(db, me, 0)),
  };
}
