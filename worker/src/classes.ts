import { authenticate, requireOwner } from './auth';
import { bumpSeq, isConstraintError, SEQ } from './db';
import { hashCode, isId, makeCode, newId, newToken, sha256Hex } from './crypto';
import { clientMajor, E, readJson } from './http';
import { clientCode, isHash, isPayload } from './keys';
import { toMember } from './mapping';
import { parseStudent, isObj, isHlc, isInt, nameOk } from './validate';
import type { Ctx } from './types';

const MAX_STUDENTS = 300;
const VN_OFFSET_MS = 7 * 3_600_000;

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
          `INSERT INTO students (id, class_id, name, grp, ord, seat, role_tag, archived, enrolled_at, archived_at, card_token, hlc, seq)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?, ${SEQ})`,
        ).bind(s.id, classId, s.name, s.group, s.order, s.seat, s.roleTag, s.archived ? 1 : 0, s.enrolledAt, s.archivedAt, s.cardToken, s.hlc);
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
    ...['marks', 'groups_done', 'sessions', 'students', 'codes', 'members'].map((t) => db.prepare(`DELETE FROM ${t} WHERE class_id = ?`).bind(id)),
    db.prepare('DELETE FROM classes WHERE id = ?').bind(id),
  ]);
  return { ok: true };
}

export async function listMembers(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  const { results } = await c.env.DB.prepare(
    'SELECT id, class_id, name, role, grp, student_id, created_at, last_seen_at, revoked_at FROM members WHERE class_id = ? ORDER BY created_at',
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
  if (b.role !== 'owner' && b.role !== 'class' && b.role !== 'group') throw E.badRequest();
  if (b.role === 'group' && !isInt(b.group, 1, 12)) throw E.badRequest();
  if (b.label != null && !(typeof b.label === 'string' && b.label.length <= 60)) throw E.badRequest();
  // P18: a 2.0 device makes the code itself and sends { hash, wrapped }; the server never sees it
  const mine = b.hash != null ? clientCode(b, me.enc) : null;
  if ((b.hash != null && !mine) || (me.enc && !mine)) throw E.badRequest();
  const made = mine ? { code: undefined, hash: mine.hash } : await makeCode(8);
  const expiresAt = c.now + 60 * 60_000;
  await c.env.DB.prepare(
    `INSERT INTO codes (code_hash, kind, class_id, role, grp, label, expires_at, created_by, wrapped) VALUES (?, 'invite', ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(made.hash, me.classId, b.role, b.role === 'group' ? b.group : null, (b.label as string) ?? null, expiresAt, me.id, mine?.wrapped ?? null).run();
  return { ...(made.code ? { code: made.code } : {}), expiresAt };
}

const ACTIVATION_TTL_MS = 14 * 86_400_000;

interface ClientActivation { studentId: string; hash: string; payload: string }
const isClientActivation = (v: unknown): v is ClientActivation => isObj(v) && isId(v.studentId) && isHash(v.hash) && isPayload(v.payload);

/** Codes made on the device (hash + the student's own name encrypted by the code), or by the server for 1.x. */
async function activationStatements(db: D1Database, me: { id: string; classId: string }, studentIds: string[], now: number, mine?: Map<string, ClientActivation>) {
  const codes = await Promise.all(studentIds.map((sid) => (mine?.get(sid) ? { code: undefined, hash: mine.get(sid)!.hash } : makeCode(8))));
  const expiresAt = now + ACTIVATION_TTL_MS;
  const stmts = studentIds.flatMap((sid, i) => [
    db.prepare("DELETE FROM codes WHERE class_id = ? AND kind = 'activation' AND student_id = ? AND used_at IS NULL").bind(me.classId, sid),
    db.prepare(`INSERT INTO codes (code_hash, kind, class_id, role, student_id, expires_at, created_by, wrapped) VALUES (?, 'activation', ?, 'student', ?, ?, ?, ?)`)
      .bind(codes[i].hash, me.classId, sid, expiresAt, me.id, mine?.get(sid)?.payload ?? null),
  ]);
  return { stmts, out: studentIds.map((studentId, i) => ({ studentId, ...(codes[i].code ? { code: codes[i].code } : {}), expiresAt })) };
}

export async function createActivation(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  const b = await readJson(c);
  let mine: Map<string, ClientActivation> | undefined;
  if (Array.isArray(b.codes)) {
    if (b.codes.length > MAX_STUDENTS || !b.codes.every(isClientActivation)) throw E.badRequest();
    mine = new Map((b.codes as ClientActivation[]).map((x) => [x.studentId, x]));
    b.studentIds = [...mine.keys()];
  } else if (me.enc) throw E.badRequest();
  if (!Array.isArray(b.studentIds) || b.studentIds.length > MAX_STUDENTS || !b.studentIds.every(isId)) throw E.badRequest();
  const db = c.env.DB;
  const { results } = await db.prepare('SELECT id FROM students WHERE class_id = ? AND archived = 0 AND device_jkt IS NULL').bind(me.classId).all<{ id: string }>();
  const ok = new Set(results.map((r) => r.id));
  const ids = [...new Set<string>(b.studentIds)].filter((id) => ok.has(id));
  if (!ids.length) return [];
  const { stmts, out } = await activationStatements(db, me, ids, c.now, mine);
  await db.batch(stmts);
  return out;
}

export async function resetDevice(c: Ctx) {
  const me = await authenticate(c, c.params.id);
  requireOwner(me);
  const db = c.env.DB;
  const sid = c.params.sid;
  if (!await db.prepare('SELECT 1 FROM students WHERE id = ? AND class_id = ?').bind(sid, me.classId).first()) throw E.notFound();
  const b = c.req.headers.get('Content-Type')?.includes('json') ? await readJson(c) : {};
  const one = { studentId: sid, hash: b.hash, payload: b.payload };
  if ((b.hash != null || me.enc) && !isClientActivation(one)) throw E.badRequest();
  const { stmts, out } = await activationStatements(db, me, [sid], c.now, b.hash != null ? new Map([[sid, one as ClientActivation]]) : undefined);
  // Bump hlc so a client doing plain LWW still takes the cleared key.
  const hlc = `${c.now.toString(36).padStart(9, '0')}.000.server`;
  await db.batch([
    bumpSeq(db),
    db.prepare(`UPDATE students SET device_pub = NULL, device_jkt = NULL, hlc = CASE WHEN ? > hlc THEN ? ELSE hlc END, seq = ${SEQ} WHERE id = ? AND class_id = ?`)
      .bind(hlc, hlc, sid, me.classId),
    db.prepare(`UPDATE members SET revoked_at = ?, seq = ${SEQ} WHERE student_id = ? AND class_id = ? AND role = 'student' AND revoked_at IS NULL`)
      .bind(c.now, sid, me.classId),
    ...stmts,
  ]);
  return out[0];
}

export async function me(c: Ctx) {
  const m = await authenticate(c);
  if (m.role !== 'student' || !m.studentId) throw E.forbidden();
  const db = c.env.DB;
  const since = new Date(c.now + VN_OFFSET_MS - 30 * 86_400_000).toISOString().slice(0, 10);
  const [cls, st, marks] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT name FROM classes WHERE id = ?').bind(m.classId),
    db.prepare('SELECT name FROM students WHERE id = ?').bind(m.studentId),
    // session_id = classId(10) ':' yyyy-mm-dd ':' slot → date starts at char 12
    db.prepare('SELECT session_id, status, time, reason FROM marks WHERE student_id = ? AND substr(session_id, 12, 10) >= ? ORDER BY session_id')
      .bind(m.studentId, since),
  ]);
  return {
    name: (st.results[0]?.name as string) ?? m.name,
    className: (cls.results[0]?.name as string) ?? '',
    marks: marks.results.map((r) => ({
      sessionId: r.session_id, date: (r.session_id as string).split(':')[1], slot: (r.session_id as string).split(':')[2],
      status: r.status, ...(r.time ? { time: r.time } : {}), ...(r.reason ? { reason: r.reason } : {}),
    })),
  };
}
