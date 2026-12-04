// P18 (spec v2 §3): end-to-end encryption, driven with the app's own crypto code (src/crypto) against the real Worker.
import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { newCode } from '../../src/crypto/codes';
import { openPull, sealClassName, sealMemberName, sealOp, sealStudent } from '../../src/crypto/rows';
import {
  answerRequest, exportPublic, importClassKey, newRawKey, newRequestPair, openAnswer, openPayload, sealPayload, setKdfIterations, unwrapWithCode, wrapForCode,
} from '../../src/crypto/wrap';
import type { Mark, Op, SyncResponse } from '../../src/types/attendance';
import { api, hlc, makeClass, markOp, sid } from './helpers';

const V2 = { client: '2.0' };
const v2 = (method: string, path: string, body?: unknown, token?: string) => api(method, path, body, token, V2);
const sync2 = (classId: string, token: string, ops: unknown[] = [], cursor = 0, hasKey = true) =>
  v2('POST', `/api/classes/${classId}/sync`, { cursor, ops, hasKey }, token);
const CLASS = '10A1 Chuyên Toán';
const opened = (key: CryptoKey, body: unknown) => openPull({ key, unreadable: '?' }, body as SyncResponse);
const NOTE = 'Sốt cao, mẹ đã gọi xin phép';
const OFFICER = 'Lê Thị Lớp Trưởng';

beforeAll(() => setKdfIterations(1000)); // 600k in the app; the maths is the same

/** Every TEXT value of every table: none may contain a personal string. */
async function plainLeaks(secrets: string[]): Promise<string[]> {
  const { results: tables } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").all<{ name: string }>();
  const leaks: string[] = [];
  for (const { name } of tables) {
    const { results: cols } = await env.DB.prepare(`SELECT name, type FROM pragma_table_info('${name}')`).all<{ name: string; type: string }>();
    for (const c of cols.filter((x) => x.type.toUpperCase() === 'TEXT')) {
      const { results } = await env.DB.prepare(`SELECT "${c.name}" AS v FROM "${name}" WHERE "${c.name}" IS NOT NULL`).all<{ v: string }>();
      for (const { v } of results) for (const s of secrets) if (String(v).includes(s)) leaks.push(`${name}.${c.name}: ${s}`);
    }
  }
  return leaks;
}

async function encryptedClass() {
  const c = makeClass(45);
  c.cls.name = CLASS;
  const raw = newRawKey();
  const key = await importClassKey(raw);
  const rec = await newCode(12);
  const body = {
    cls: { ...c.cls, name: await sealClassName(key, c.classId, CLASS) },
    students: await Promise.all(c.students.map((s) => sealStudent(key, s as never))),
    enc: true, recovery: { hash: rec.hash, wrapped: await wrapForCode(raw, rec.code, c.classId) },
  };
  const r = await v2('POST', '/api/classes', body);
  expect(r.status).toBe(200);
  expect(r.body.recoveryCode).toBeUndefined(); // the server never had it
  return { ...c, raw, key, recovery: rec.code, token: r.body.token as string };
}

const invite = async (classId: string, token: string, raw: Uint8Array<ArrayBuffer>, role: string, group?: number) => {
  const { code, hash } = await newCode(8);
  const r = await v2('POST', `/api/classes/${classId}/invites`, { role, group, label: 'x', hash, wrapped: await wrapForCode(raw, code, classId) }, token);
  expect(r.status).toBe(200);
  return code;
};

describe('P18 end-to-end encryption', () => {
  it('owner, lớp trưởng, tổ trưởng and student QR join; DB holds no plain personal field', async () => {
    const t = await encryptedClass();
    const s0 = t.students[0]!;
    const mark = { ...markOp(t.classId, sid(t.classId), s0.id, 'abs_ex', hlc(2_000_000)).mark, reasons: ['suc_khoe'], reason: 'om', note: NOTE } as unknown as Mark;
    const op = { opId: crypto.randomUUID(), classId: t.classId, createdAt: 1, kind: 'mark', mark } as Op;
    const ok = await sync2(t.classId, t.token, [await sealOp(t.key, op)]);
    expect(ok.status).toBe(200);
    expect(ok.body.rejected).toEqual([]);
    // plain personal fields are refused on an encrypted class
    const plain = await sync2(t.classId, t.token, [{ ...op, opId: crypto.randomUUID(), mark: { ...mark, hlc: hlc(2_000_001), reasons: undefined, reason: undefined } }]);
    expect(plain.body.rejected[0].reason).toBe('plaintext');

    // lớp trưởng and tổ trưởng: unchanged 8-char codes, K unwrapped from the join answer
    for (const [role, group] of [['class', undefined], ['group', 2]] as const) {
      const code = await invite(t.classId, t.token, t.raw, role, group);
      expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
      const j = await v2('POST', '/api/join', { code });
      expect(j.status).toBe(200);
      const raw = await unwrapWithCode(j.body.wrapped, code, t.classId);
      expect([...raw]).toEqual([...t.raw]);
      const key = await importClassKey(raw);
      expect((await v2('POST', `/api/classes/${t.classId}/me`, { name: OFFICER }, j.body.token)).status).toBe(400); // plain name refused
      expect((await v2('POST', `/api/classes/${t.classId}/me`, { name: await sealMemberName(key, t.classId, j.body.memberId, OFFICER) }, j.body.token)).status).toBe(200);
      const pulled = await opened(key, (await sync2(t.classId, j.body.token)).body);
      expect(pulled.students.map((s) => s.name)).toContain(s0.name);
      if (role === 'class') {
        expect(pulled.cls?.name).toBe(CLASS);
        expect(pulled.members.map((m) => m.name)).toContain(OFFICER);
        expect(pulled.marks[0]).toMatchObject({ reasons: ['suc_khoe'], note: NOTE });
      }
      expect((await v2('POST', '/api/join', { code })).status).toBe(404); // one use
    }
    const { results: codes } = await env.DB.prepare("SELECT wrapped FROM codes WHERE class_id = ? AND kind = 'invite'").bind(t.classId).all<{ wrapped: string | null }>();
    expect(codes.every((c) => c.wrapped === null)).toBe(true); // a used code unlocks nothing later

    // student QR activation: the code carries only the student's own name
    const s1 = t.students[1]!;
    const { code, hash } = await newCode(8);
    const payload = await sealPayload({ n: s1.name, c: CLASS }, code, t.classId, s1.id);
    const act = await v2('POST', `/api/classes/${t.classId}/activation`, { codes: [{ studentId: s1.id, hash, payload }] }, t.token);
    expect(act.body).toEqual([{ studentId: s1.id, expiresAt: expect.any(Number) }]);
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const devicePub = await crypto.subtle.exportKey('jwk', kp.publicKey);
    const sj = await v2('POST', '/api/join', { code, name: 'Học sinh', devicePub });
    expect(sj.status).toBe(200);
    expect(sj.body.wrapped).toBeUndefined();
    expect(await openPayload(sj.body.payload, code, t.classId, s1.id)).toEqual({ n: s1.name, c: CLASS });
    expect((await sync2(t.classId, sj.body.token, [], 0, false)).status).toBe(200); // students never hold K
    expect((await v2('GET', '/api/me', undefined, sj.body.token)).status).toBe(200);

    const secrets = [CLASS, NOTE, OFFICER, 'suc_khoe', ...t.students.map((s) => s.name)];
    expect(await plainLeaks(secrets)).toEqual([]);
  });

  it('revoked members, keyless staff and pre-2.0 apps get nothing', async () => {
    const t = await encryptedClass();
    const code = await invite(t.classId, t.token, t.raw, 'class');
    const j = (await v2('POST', '/api/join', { code })).body;
    expect((await sync2(t.classId, j.token, [], 0, false)).status).toBe(409); // need_key without K
    expect((await v2('POST', `/api/classes/${t.classId}/members/${j.memberId}/revoke`, undefined, t.token)).status).toBe(200);
    expect((await sync2(t.classId, j.token)).status).toBe(401);
    expect((await v2('POST', `/api/classes/${t.classId}/me`, { keyPub: await exportPublic((await newRequestPair()).publicKey) }, j.token)).status).toBe(401);
    // a 1.1 app: 426 everywhere on an encrypted class
    const old = await api('POST', `/api/classes/${t.classId}/sync`, { cursor: 0, ops: [] }, t.token);
    expect(old.status).toBe(426);
    expect(old.body.message).toBe('Cập nhật ứng dụng để tiếp tục');
    expect((await api('POST', '/api/join', { code: await invite(t.classId, t.token, t.raw, 'class'), name: 'x' })).status).toBe(426);
    expect((await api('POST', '/api/recover', { recoveryCode: t.recovery })).status).toBe(426);
  });

  it('losing every device: the recovery code alone restores readable data', async () => {
    const t = await encryptedClass();
    const s0 = t.students[0]!;
    const mark = { ...markOp(t.classId, sid(t.classId), s0.id, 'late_ex', hlc(2_000_000)).mark, reasons: ['ket_xe'], note: NOTE } as unknown as Mark;
    await sync2(t.classId, t.token, [await sealOp(t.key, { opId: crypto.randomUUID(), classId: t.classId, createdAt: 1, kind: 'mark', mark } as Op)]);
    const r = await v2('POST', '/api/recover', { recoveryCode: t.recovery.toLowerCase().replace(/-/g, ' ') });
    expect(r.status).toBe(200);
    const key = await importClassKey(await unwrapWithCode(r.body.wrapped, t.recovery, t.classId));
    const pulled = await opened(key, (await sync2(t.classId, r.body.token)).body);
    expect(pulled.cls?.name).toBe(CLASS);
    expect(pulled.students.map((s) => s.name).sort()).toEqual(t.students.map((s) => s.name).sort());
    expect(pulled.marks[0]).toMatchObject({ status: 'late_ex', reasons: ['ket_xe'], note: NOTE });
    await expect(unwrapWithCode(r.body.wrapped, 'AAAA-BBBB-CCCC', t.classId)).rejects.toThrow(); // a wrong code opens nothing
  });

  it('a 1.1 class migrates on the owner\'s first 2.0 sync; 2.0 members get K; old apps get 426', async () => {
    // 1.1 era: plain class, a plain reason and note, a member with a plain name, a second owner device
    const c = makeClass(45);
    c.cls.name = CLASS;
    const made = await api('POST', '/api/classes', { cls: c.cls, students: c.students });
    const owner = made.body.token as string;
    const s0 = c.students[0]!;
    await api('POST', `/api/classes/${c.classId}/sync`, { cursor: 0, ops: [markOp(c.classId, sid(c.classId), s0.id, 'abs_ex', hlc(2_000_000), { reason: 'om', note: NOTE })] }, owner);
    const inv = (await api('POST', `/api/classes/${c.classId}/invites`, { role: 'class', label: 'x' }, owner)).body.code;
    const m = (await api('POST', '/api/join', { code: inv, name: OFFICER })).body; // later updates to 2.0
    const inv2 = (await api('POST', `/api/classes/${c.classId}/invites`, { role: 'owner', label: 'x' }, owner)).body.code;
    const owner2 = (await api('POST', '/api/join', { code: inv2, name: 'Máy hai' })).body;
    expect((await sync2(c.classId, m.token, [], 0, false)).body.enc).toBe(false); // not encrypted yet

    // owner device on 2.0: pull, claim with a new recovery code, re-upload every personal field
    const raw = newRawKey();
    const key = await importClassKey(raw);
    const first = (await sync2(c.classId, owner, [], 0, false)).body;
    expect(first.enc).toBe(false);
    const rec = await newCode(12);
    expect((await v2('POST', `/api/classes/${c.classId}/encrypt/start`, { recovery: { hash: rec.hash, wrapped: await wrapForCode(raw, rec.code, c.classId) } }, owner)).status).toBe(200);
    const lost = await v2('POST', `/api/classes/${c.classId}/encrypt/start`, { recovery: { hash: rec.hash, wrapped: await wrapForCode(raw, rec.code, c.classId) } }, owner2.token);
    expect(lost.body).toMatchObject({ error: 'already_encrypted', by: made.body.memberId });
    expect((await api('POST', '/api/recover', { recoveryCode: made.body.recoveryCode }, undefined, V2)).status).toBe(404); // old code replaced
    const students = await Promise.all(first.students.map(async (s: { id: string; name: string; hlc: string; classId: string }) => ({ id: s.id, hlc: s.hlc, name: (await sealStudent(key, s as never)).name })));
    const members = await Promise.all(first.members.map(async (x: { id: string; name: string }) => ({ id: x.id, name: await sealMemberName(key, c.classId, x.id, x.name) })));
    const marks = await Promise.all(first.marks.map(async (x: Mark) => {
      const sealed = (await sealOp(key, { opId: 'x', classId: c.classId, createdAt: 1, kind: 'mark', mark: x } as Op) as { mark: { reasons?: string; note?: string } }).mark;
      return { sessionId: x.sessionId, studentId: x.studentId, hlc: x.hlc, reasons: sealed.reasons, note: sealed.note };
    }));
    expect((await plainLeaks([OFFICER, NOTE])).length).toBeGreaterThan(1); // the check does see plain rows
    const enc = await v2('POST', `/api/classes/${c.classId}/encrypt`, { cls: { name: await sealClassName(key, c.classId, CLASS), hlc: first.cls.hlc }, students, members, marks }, owner);
    expect(enc.body).toEqual({ remaining: 0 });
    expect((await sync2(c.classId, owner)).body.migrating).toBe(false);

    // the 1.1 app is now refused; the 2.0 member asks for K, the owner device answers
    expect((await api('POST', `/api/classes/${c.classId}/sync`, { cursor: 0, ops: [] }, m.token)).status).toBe(426);
    const need = await sync2(c.classId, m.token, [], 0, false);
    expect(need.body).toMatchObject({ error: 'need_key', myKey: null });
    const pair = await newRequestPair();
    await v2('POST', `/api/classes/${c.classId}/me`, { keyPub: await exportPublic(pair.publicKey) }, m.token);
    const reqs = (await sync2(c.classId, owner)).body.keyRequests;
    expect(reqs.map((x: { memberId: string }) => x.memberId)).toEqual([m.memberId]);
    const ans = await answerRequest(raw, c.classId, m.memberId, reqs[0].pub);
    expect((await v2('POST', `/api/classes/${c.classId}/keys`, { answers: [{ memberId: m.memberId, ...ans }] }, owner)).status).toBe(200);
    const got = (await sync2(c.classId, m.token, [], 0, false)).body.myKey;
    const mKey = await importClassKey(await openAnswer(pair.privateKey, c.classId, m.memberId, got));
    const pulled = await opened(mKey, (await sync2(c.classId, m.token)).body);
    expect(pulled.students.map((s) => s.name)).toContain(s0.name);
    expect(pulled.members.map((x) => x.name)).toContain(OFFICER);
    expect(pulled.marks[0]).toMatchObject({ reasons: ['suc_khoe'], note: NOTE });
    expect(pulled.marks[0]!.reason).toBeUndefined(); // the 1.1 'om' mirror is gone from the server
    expect(await plainLeaks([CLASS, NOTE, OFFICER, ...c.students.map((s) => s.name)])).toEqual([]);
  });
});
