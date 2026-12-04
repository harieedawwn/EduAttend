// A class created in 1.1 becomes end-to-end encrypted on its owner's first 2.0 sync (spec v2 §3).
// 1. claim: K is made and stored here first, then POST /encrypt/start with a new recovery code (old codes are
//    replaced: this device never knew them). 2. re-upload: encrypted copies of every personal field, guarded by
//    each row's hlc; repeated until the server counts no plain row left.
import { db, getMeta, setMeta } from '../db/schema';
import { classKey, dropClassKey, newClassKey, rawClassKey } from '../crypto/store';
import { sealClassName, sealMark, sealMemberName } from '../crypto/rows';
import { aad, seal } from '../crypto/fields';
import { ApiError, call } from './api';
import { keyCode } from './codes';
import { allowKey } from './keys';

const pendingKey = (id: string) => `recoveryPending:${id}`;
const CHUNK = 250;

/** 'started' (show the code), 'lost' (another owner device won: this one asks for K instead). */
export async function startMigration(classId: string, show: (code: string, className: string) => void): Promise<'started' | 'lost'> {
  const cls = (await db.classes.get(classId))!;
  if (!(await rawClassKey(classId))) await newClassKey(classId);
  // the same code across retries: a lost answer must not leave a recovery code nobody saw
  const rec = await getMeta<Awaited<ReturnType<typeof keyCode>> | undefined>(pendingKey(classId), undefined) ?? await keyCode(classId, 12);
  await setMeta(pendingKey(classId), rec);
  try {
    await call('POST', `/classes/${classId}/encrypt/start`, { token: cls.token, body: { recovery: { hash: rec.hash, wrapped: rec.wrapped } } });
  } catch (e) {
    if (e instanceof ApiError && e.code === 'already_encrypted') {
      await dropClassKey(classId);
      await db.meta.delete(pendingKey(classId));
      await db.classes.update(classId, { enc: true });
      return 'lost';
    }
    throw e;
  }
  const others = (await db.members.where('classId').equals(classId).toArray()).filter((m) => m.id !== cls.myMemberId && !m.revokedAt);
  await setMeta(allowKey(classId), others.map((m) => m.id));
  await db.classes.update(classId, { enc: true });
  await db.meta.delete(pendingKey(classId));
  show(rec.code, cls.name);
  return 'started';
}

/** Re-upload personal fields encrypted. Returns how many plain rows the server still counts. */
export async function continueMigration(classId: string): Promise<number> {
  const cls = (await db.classes.get(classId))!;
  const key = await classKey(classId);
  if (!key || !cls.token) return -1;
  const students = await Promise.all((await db.students.where('classId').equals(classId).toArray())
    .map(async (s) => ({ id: s.id, hlc: s.hlc, name: await seal(key, aad(classId, 'students', s.id, 'name'), s.name) })));
  const members = await Promise.all((await db.members.where('classId').equals(classId).toArray()).filter((m) => m.name)
    .map(async (m) => ({ id: m.id, name: await sealMemberName(key, classId, m.id, m.name) })));
  const marks = await Promise.all((await db.marks.where('[classId+date]').between([classId, ''], [classId, '￿']).toArray())
    .filter((m) => m.reason || m.reasons?.length || m.note)
    .map(async (m) => {
      const s = await sealMark(key, m) as unknown as { reasons?: string; note?: string };
      return { sessionId: m.sessionId, studentId: m.studentId, hlc: m.hlc, reasons: s.reasons ?? null, note: s.note ?? null };
    }));
  const rows: { students?: unknown[]; members?: unknown[]; marks?: unknown[] }[] = [];
  for (const [k, list] of [['students', students], ['members', members], ['marks', marks]] as const) {
    for (let i = 0; i < list.length; i += CHUNK) rows.push({ [k]: list.slice(i, i + CHUNK) });
  }
  let remaining = -1;
  const first = { cls: { name: await sealClassName(key, classId, cls.name), hlc: cls.hlc } };
  for (const [i, body] of (rows.length ? rows : [{}]).entries()) {
    remaining = (await call<{ remaining: number }>('POST', `/classes/${classId}/encrypt`, { token: cls.token, body: i === 0 ? { ...first, ...body } : body })).remaining;
  }
  return remaining;
}
