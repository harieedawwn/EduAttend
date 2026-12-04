import { authenticate, requireOwner } from './auth';
import { bumpSeq, isConstraintError, SEQ } from './db';
import { hashCode, isId, makeCode, newId, newToken, sha256Hex } from './crypto';
import { clientMajor, E, readJson } from './http';
import { clientCode } from './keys';
import { toMember } from './mapping';
import { parseStudent, isObj, isHlc, isInt, nameOk } from './validate';
import type { Ctx } from './types';

const MAX_STUDENTS = 300;

async function newMemberToken(): Promise<{ token: string; hash: string }> {
  const token = newToken();
  return { token, hash: await sha256Hex(token) };
}

const insertOwner = (db: D1Database, id: string, classId: string, name: string, hash: string, now: number) =>
  db.prepare(`INSERT INTO members (id, class_id, name, role, token_hash, created_at, seq) VALUES (?,?,?,'owner',?,?, ${SEQ})`)
    .bind(id, classId, name, hash, now);

export async function createClass(c: Ctx) {
  const body = await readJson(c);
  const cls = body.cls;
  // P18: a 2.0 device sends the class already encrypted, with its own recovery code (hash + wrapped K)
  const enc = body.enc === true;
  const rec = enc ? clientCode(body.recovery, true) : null;
  if (enc && !rec) throw E.badRequest();
  if (!enc && isObj(cls) && typeof cls.name === 'string' && cls.name.length > 60) throw E.badRequest('Tên lớp dài quá 60 ký tự.');
  if (!isObj(cls) || !isId(cls.id) || !nameOk(cls.name, 60, enc) || !isObj(cls.settings) || !isHlc(cls.hlc) || !isInt(cls.createdAt, 0, 8.64e15)) throw E.badRequest();
  const settings = JSON.stringify(cls.settings);
  if (settings.length > 2000 || !Array.isArray(body.students) || body.students.length > MAX_STUDENTS) throw E.badRequest();
  const classId = cls.id;
  const students = body.students.map((s: unknown) => parseStudent(s, classId, enc));
  const ids = new Set<string>();
  for (const s of students) {
    if ('err' in s) throw E.badRequest(s.err === 'bad_student' ? 'Có học sinh có tên không hợp lệ (tối đa 100 ký tự).' : undefined);
    if (ids.has(s.ok.id)) throw E.badRequest();
    ids.add(s.ok.id);
  }
  const db = c.env.DB;
  if (await db.prepare('SELECT 1 FROM classes WHERE id = ?').bind(classId).first()) throw E.classExists();

  const memberId = newId();
  const { token, hash } = await newMemberToken();
  const recovery = rec ? { code: undefined, hash: rec.hash } : await makeCode(12);
  const ownerName = enc ? '' : 'Giáo viên';
  try {
    await db.batch([
      bumpSeq(db),
      db.prepare(`INSERT INTO classes (id, name, settings, created_at, enc, enc_by, hlc, seq) VALUES (?,?,?,?,?,?,?, ${SEQ})`)
        .bind(classId, (cls.name as string).trim(), settings, cls.createdAt, enc ? 1 : 0, enc ? memberId : null, cls.hlc),
      ...students.map((p) => {
        const s = ('ok' in p ? p.ok : null)!;
        return db.prepare(
          `INSERT INTO students (id, class_id, name, grp, ord, seat, role_tag, archived, enrolled_at, archived_at, hlc, seq)
           VALUES (?,?,?,?,?,?,?,?,?,?,?, ${SEQ})`,
        ).bind(s.id, classId, s.name, s.group, s.order, s.seat, s.roleTag, s.archived ? 1 : 0, s.enrolledAt, s.archivedAt, s.hlc);
      }),
      insertOwner(db, memberId, classId, ownerName, hash, c.now),
      db.prepare(`INSERT INTO codes (code_hash, kind, class_id, role, created_by, wrapped) VALUES (?, 'recovery', ?, 'owner', ?, ?)`)
        .bind(recovery.hash, classId, memberId, rec?.wrapped ?? null),
    ]);
  } catch (e) {
    if (isConstraintError(e)) throw E.classExists(); // a student id is already taken elsewhere
    throw e;
  }
  return { classId, token, memberId, ...(recovery.code ? { recoveryCode: recovery.code } : {}) };
}

export async function recover(c: Ctx) {
  const body = await readJson(c);
  if (typeof body.recoveryCode !== 'string') throw E.badRequest();
  const db = c.env.DB;
  const row = await db.prepare("SELECT k.class_id, k.wrapped, c.enc FROM codes k JOIN classes c ON c.id = k.class_id WHERE k.code_hash = ? AND k.kind = 'recovery'")
    .bind(await hashCode(body.recoveryCode)).first<{ class_id: string; wrapped: string | null; enc: number }>();
  if (!row) throw E.invalidCode();
  if (row.enc && clientMajor(c.req) < 2) throw E.upgrade();
  const memberId = newId();
  const { token, hash } = await newMemberToken();
  await db.batch([bumpSeq(db), insertOwner(db, memberId, row.class_id, row.enc ? '' : 'Giáo viên (khôi phục)', hash, c.now)]);
  return { classId: row.class_id, token, memberId, enc: !!row.enc, ...(row.wrapped ? { wrapped: row.wrapped } : {}) };
}

export async function deleteClass(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  const db = c.env.DB;
  const id = me.classId;
  await db.batch([
    ...['marks', 'sessions', 'students', 'codes', 'members'].map((t) => db.prepare(`DELETE FROM ${t} WHERE class_id = ?`).bind(id)),
    db.prepare('DELETE FROM classes WHERE id = ?').bind(id),
  ]);
  return { ok: true };
}

export async function listMembers(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  const { results } = await c.env.DB.prepare(
    'SELECT id, class_id, name, role, created_at, last_seen_at, revoked_at FROM members WHERE class_id = ? ORDER BY created_at',
  ).bind(me.classId).all();
  return results.map(toMember);
}

export async function revokeMember(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  if (c.params.mid === me.id) throw E.badRequest('Không thể tự thu hồi quyền của chính mình.');
  const db = c.env.DB;
  const target = await db.prepare('SELECT id FROM members WHERE id = ? AND class_id = ?').bind(c.params.mid, me.classId).first();
  if (!target) throw E.notFound();
  await db.batch([
    bumpSeq(db),
    db.prepare(`UPDATE members SET revoked_at = ?, seq = ${SEQ} WHERE id = ? AND revoked_at IS NULL`).bind(c.now, c.params.mid),
  ]);
  return { ok: true };
}

export async function createInvite(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  const b = await readJson(c);
  if (b.role !== 'owner' && b.role !== 'class') throw E.badRequest();
  if (b.label != null && !(typeof b.label === 'string' && b.label.length <= 60)) throw E.badRequest();
  // P18: a 2.0 device makes the code itself and sends { hash, wrapped }; the server never sees it
  const mine = b.hash != null ? clientCode(b, me.enc) : null;
  if ((b.hash != null && !mine) || (me.enc && !mine)) throw E.badRequest();
  const made = mine ? { code: undefined, hash: mine.hash } : await makeCode(8);
  const expiresAt = c.now + 60 * 60_000;
  await c.env.DB.prepare(
    `INSERT INTO codes (code_hash, kind, class_id, role, label, expires_at, created_by, wrapped) VALUES (?, 'invite', ?, ?, ?, ?, ?, ?)`,
  ).bind(made.hash, me.classId, b.role, (b.label as string) ?? null, expiresAt, me.id, mine?.wrapped ?? null).run();
  return { ...(made.code ? { code: made.code } : {}), expiresAt };
}
