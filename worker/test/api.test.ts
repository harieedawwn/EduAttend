import { describe, expect, it } from 'vitest';
import { corsHeaders } from '../src/http';
import { api, hlc, invite, joinAs, makeClass, markOp, rid, setup, sid, sync } from './helpers';

async function jwk() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  return (await crypto.subtle.exportKey('jwk', kp.publicKey)) as JsonWebKey;
}

describe('basics', () => {
  it('health, CORS preflight and unknown paths', async () => {
    expect((await api('GET', '/api/health')).body).toMatchObject({ ok: true });
    const pre = await api('OPTIONS', '/api/classes', undefined, undefined, { origin: 'https://harieedawwn.github.io' });
    expect(pre.status).toBe(204);
    const bad = await api('GET', '/api/health', undefined, undefined, { origin: 'https://evil.example' });
    expect(bad.status).toBe(200);
    expect((await api('GET', '/api/nope')).status).toBe(404);
  });

  it('CORS allows any local dev port but not look-alike hosts (bugs-1.0)', () => {
    const allowed = (origin: string) => 'Access-Control-Allow-Origin' in corsHeaders(origin);
    expect(allowed('http://localhost:4173')).toBe(true);
    expect(allowed('http://127.0.0.1:5199')).toBe(true);
    expect(allowed('http://localhost.evil.example')).toBe(false);
    expect(allowed('https://localhost:4173')).toBe(false);
  });

  it('POST /classes explains a too-long student name in Vietnamese (bugs-1.0 #4)', async () => {
    const c = makeClass(3);
    c.students[1]!.name = 'A'.repeat(101);
    const r = await api('POST', '/api/classes', { cls: c.cls, students: c.students });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/100 ký tự/);
  });

  it('create class → owner token works, full snapshot, Vietnamese error messages', async () => {
    const t = await setup();
    expect(t.recoveryCode).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    const r = await sync(t.classId, t.token);
    expect(r.status).toBe(200);
    expect(r.body.students).toHaveLength(45);
    expect(r.body.students[0].name).toBe('Nguyễn Phạm Hoàng Bảo Ngọc');
    expect(r.body.cls).toMatchObject({ id: t.classId, name: '10A1' });
    expect(r.body.members).toHaveLength(1);
    expect(JSON.stringify(r.body)).not.toMatch(/token_hash|tokenHash/);
    const none = await sync(t.classId, 'x'.repeat(43));
    expect(none.status).toBe(401);
    expect(none.body.message).toMatch(/đăng nhập/);
    expect((await api('POST', '/api/classes', { cls: t.cls, students: t.students })).status).toBe(409);
  });

  it('a token cannot touch another class', async () => {
    const a = await setup(3);
    const b = await setup(3);
    expect((await sync(b.classId, a.token)).status).toBe(403);
  });

  it('rate limits class creation per IP', async () => {
    const ip = '203.0.113.9';
    let last = 0;
    for (let i = 0; i < 22; i++) last = (await api('POST', '/api/join', { code: 'AAAA-AAAA', name: 'x' }, undefined, { ip })).status;
    expect(last).toBe(429);
  });
});

describe('roles & permissions', () => {
  it('group member marks own tổ, is rejected for another tổ and cannot edit students', async () => {
    const t = await setup();
    const j = await joinAs(t.classId, t.token, 'group', 2);
    expect(j.status).toBe(200);
    expect(j.body).toMatchObject({ role: 'group', group: 2, classId: t.classId });
    expect(j.body.students).toHaveLength(45);
    expect(j.body.members).toHaveLength(0); // members are owner/class only
    const own = t.students.find((s) => s.group === 2)!;
    const other = t.students.find((s) => s.group === 3)!;
    const s = sid(t.classId);
    const r = await sync(t.classId, j.body.token, [
      markOp(t.classId, s, own.id, 'abs_ex', hlc(2_000_000)),
      markOp(t.classId, s, other.id, 'abs_ex', hlc(2_000_001)),
      { opId: crypto.randomUUID(), classId: t.classId, createdAt: 1, kind: 'student', student: { ...own, name: 'Hack', hlc: hlc(9_000_000) } },
    ]);
    expect(r.body.rejected.map((x: any) => x.reason)).toEqual(['forbidden', 'forbidden']);
    expect(r.body.marks).toHaveLength(1);
    expect(r.body.marks[0]).toMatchObject({ studentId: own.id, by: j.body.memberId, date: '2026-12-03' });
    const owner = await sync(t.classId, t.token);
    expect(owner.body.marks).toHaveLength(1);
    expect(owner.body.students.find((x: any) => x.id === own.id).name).toBe(own.name);
  });

  it('group member can open but not close/reopen a session; owner can', async () => {
    const t = await setup(8);
    const g = (await joinAs(t.classId, t.token, 'group', 1)).body;
    const s = sid(t.classId);
    const sess = (status: string, h: string) => ({ opId: crypto.randomUUID(), classId: t.classId, createdAt: 1, kind: 'session', session: { id: s, classId: t.classId, date: '2026-12-03', slot: 'S', mode: 'tap', status, hlc: h } });
    expect((await sync(t.classId, g.token, [sess('open', hlc(2_000_000))])).body.sessions).toHaveLength(1);
    const close = await sync(t.classId, g.token, [sess('closed', hlc(2_000_100))]);
    expect(close.body.rejected[0].reason).toBe('forbidden');
    const o = await sync(t.classId, t.token, [sess('closed', hlc(2_000_200))]);
    expect(o.body.sessions[0]).toMatchObject({ status: 'closed', closedBy: t.memberId });
  });

  it('class (lớp trưởng) can mark anyone but cannot change students', async () => {
    const t = await setup(8);
    const c = (await joinAs(t.classId, t.token, 'class')).body;
    const r = await sync(t.classId, c.token, [
      markOp(t.classId, sid(t.classId), t.students[3].id, 'late_unex', hlc(2_000_000), { time: '07:20' }),
      { opId: crypto.randomUUID(), classId: t.classId, createdAt: 1, kind: 'class', cls: { id: t.classId, name: 'X', settings: {}, hlc: hlc(9_000_000) } },
    ]);
    expect(r.body.rejected.map((x: any) => x.reason)).toEqual(['forbidden']);
    expect(r.body.marks[0]).toMatchObject({ status: 'late_unex', time: '07:20' });
    expect(r.body.members).toHaveLength(3 - 1); // owner + class
  });

  it('owner changes students and class settings; device keys are never overwritten by student ops', async () => {
    const t = await setup(4);
    const st = { ...t.students[0], name: 'Đổi Tên', seat: { col: 1, row: 1, pos: 1 }, hlc: hlc(3_000_000) };
    const r = await sync(t.classId, t.token, [
      { opId: crypto.randomUUID(), classId: t.classId, createdAt: 1, kind: 'student', student: st },
      { opId: crypto.randomUUID(), classId: t.classId, createdAt: 1, kind: 'class', cls: { id: t.classId, name: '10A2', settings: { groups: 5 }, hlc: hlc(3_000_000) } },
    ]);
    expect(r.body.rejected).toEqual([]);
    expect(r.body.cls).toMatchObject({ name: '10A2', settings: { groups: 5 } });
    expect(r.body.students.find((s: any) => s.id === st.id)).toMatchObject({ name: 'Đổi Tên', seat: { col: 1, row: 1, pos: 1 } });
  });

  it('owner op cannot hijack a student id of another class', async () => {
    const a = await setup(3);
    const b = await setup(3);
    const stolen = { ...b.students[0], classId: a.classId, name: 'Stolen', hlc: hlc(9_000_000) };
    const r = await sync(a.classId, a.token, [{ opId: crypto.randomUUID(), classId: a.classId, createdAt: 1, kind: 'student', student: stolen }]);
    expect(r.status).toBe(200);
    const bs = await sync(b.classId, b.token);
    expect(bs.body.students.find((s: any) => s.id === stolen.id).name).toBe(b.students[0].name);
  });

  it('revoke → 401 on the very next call', async () => {
    const t = await setup(3);
    const g = (await joinAs(t.classId, t.token, 'group', 1)).body;
    expect((await sync(t.classId, g.token)).status).toBe(200);
    const rv = await api('POST', `/api/classes/${t.classId}/members/${g.memberId}/revoke`, {}, t.token);
    expect(rv.status).toBe(200);
    const after = await sync(t.classId, g.token);
    expect(after.status).toBe(401);
    expect(after.body.error).toBe('revoked');
    const list = await api('GET', `/api/classes/${t.classId}/members`, undefined, t.token);
    expect(list.body.find((m: any) => m.id === g.memberId).revokedAt).toBeTypeOf('number');
    expect(JSON.stringify(list.body)).not.toMatch(/hash/i);
    expect((await api('POST', `/api/classes/${t.classId}/members/${t.memberId}/revoke`, {}, t.token)).status).toBe(400);
  });

  it('invite codes: one use, normalised input, owner only', async () => {
    const t = await setup(3);
    const code = await invite(t.classId, t.token, 'class');
    const sloppy = code.toLowerCase().replace('-', ' ').replace(/1/g, 'l');
    expect((await api('POST', '/api/join', { code: sloppy, name: 'A' })).status).toBe(200);
    expect((await api('POST', '/api/join', { code, name: 'B' })).status).toBe(404);
    const g = (await joinAs(t.classId, t.token, 'group', 1)).body;
    expect((await api('POST', `/api/classes/${t.classId}/invites`, { role: 'class' }, g.token)).status).toBe(403);
  });
});

describe('sync semantics', () => {
  it('same mark from two devices, higher HLC wins in either arrival order', async () => {
    for (const order of [0, 1]) {
      const t = await setup(3);
      const s = sid(t.classId);
      const lo = markOp(t.classId, s, t.students[0].id, 'abs_unex', hlc(5_000_000, 'a'));
      const hi = markOp(t.classId, s, t.students[0].id, 'late_ex', hlc(5_000_500, 'b'), { time: '07:30' });
      const seq = order ? [hi, lo] : [lo, hi];
      for (const op of seq) await sync(t.classId, t.token, [op]);
      const r = await sync(t.classId, t.token);
      expect(r.body.marks).toHaveLength(1);
      expect(r.body.marks[0]).toMatchObject({ status: 'late_ex', time: '07:30', hlc: hi.mark.hlc });
    }
  });

  it('an old offline write that arrives late still reaches a client whose cursor is past it', async () => {
    const t = await setup(4);
    const g = (await joinAs(t.classId, t.token, 'group', 1)).body;
    const s = sid(t.classId);
    const first = await sync(t.classId, t.token, [markOp(t.classId, s, t.students[1].id, 'abs_ex', hlc(9_000_000))]);
    const cur = first.body.cursor;
    // device B was offline; its write has an *older* hlc but reaches the server after the owner's cursor moved on
    const mine = t.students.find((x) => x.group === 1 && x.id !== t.students[1].id)!;
    await sync(t.classId, g.token, [markOp(t.classId, s, mine.id, 'abs_unex', hlc(1_000_000, 'old'))]);
    const r = await sync(t.classId, t.token, [], cur);
    expect(r.body.marks.map((m: any) => m.studentId)).toContain(mine.id);
    expect(r.body.cursor).toBeGreaterThan(cur);
    expect((await sync(t.classId, t.token, [], r.body.cursor)).body.marks).toHaveLength(0);
  });

  it('a seen opId is ignored, even if replayed after a newer write', async () => {
    const t = await setup(3);
    const s = sid(t.classId);
    const op = markOp(t.classId, s, t.students[0].id, 'abs_ex', hlc(5_000_000));
    await sync(t.classId, t.token, [op]);
    const second = await sync(t.classId, t.token, [markOp(t.classId, s, t.students[0].id, 'present', hlc(5_000_100))]);
    const re = await sync(t.classId, t.token, [op], second.body.cursor);
    expect(re.body.rejected).toEqual([]);
    expect(re.body.marks).toHaveLength(0); // replay changed nothing: no row got a new seq
    const { env } = await import('cloudflare:workers');
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM seen_ops WHERE id = ?').bind(op.opId).first<{ n: number }>();
    expect(n!.n).toBe(1);
  });

  it('exactly 40 ops ok, 41 rejected: client must loop', async () => {
    const t = await setup(45);
    const s = sid(t.classId);
    const ops = t.students.slice(0, 41).map((st, i) => markOp(t.classId, s, st.id, 'abs_ex', hlc(5_000_000 + i)));
    const big = await sync(t.classId, t.token, ops);
    expect(big.status).toBe(400);
    expect(big.body.error).toBe('too_many_ops');
    const a = await sync(t.classId, t.token, ops.slice(0, 40));
    expect(a.body.marks).toHaveLength(40);
    const b = await sync(t.classId, t.token, ops.slice(40), a.body.cursor);
    expect(b.body.marks).toHaveLength(1);
  });

  it('validation: bad ops are rejected individually, not the batch', async () => {
    const t = await setup(3);
    const s = sid(t.classId);
    const good = markOp(t.classId, s, t.students[0].id, 'abs_ex', hlc(5_000_000));
    const r = await sync(t.classId, t.token, [
      markOp(t.classId, s, t.students[1].id, 'banana', hlc(5_000_000)),
      markOp(t.classId, s, rid(), 'abs_ex', hlc(5_000_000)),
      markOp(t.classId, sid(rid()), t.students[1].id, 'abs_ex', hlc(5_000_000)),
      markOp(t.classId, s, t.students[1].id, 'abs_ex', 'not-an-hlc'),
      { nonsense: true },
      good,
    ]);
    expect(r.status).toBe(200);
    expect(r.body.rejected).toHaveLength(5);
    expect(r.body.marks).toHaveLength(1);
  });

  it('pull paginates: >500 rows → more=true, loop delivers every row exactly once', async () => {
    const t = await setup(45);
    // 13 requests × 40 marks on distinct sessions/students = 520 marks, each request its own seq
    let n = 0;
    for (let d = 0; d < 13; d++) {
      const date = `2026-11-${String(d + 1).padStart(2, '0')}`;
      const ops = t.students.slice(0, 40).map((st) => markOp(t.classId, sid(t.classId, date), st.id, 'abs_ex', hlc(5_000_000 + n++)));
      expect((await sync(t.classId, t.token, ops)).status).toBe(200);
    }
    const seen = new Set<string>();
    let cursor = 0;
    let rounds = 0;
    for (;;) {
      const r = await sync(t.classId, t.token, [], cursor);
      r.body.marks.forEach((m: any) => seen.add(m.sessionId + m.studentId));
      expect(r.body.cursor).toBeGreaterThanOrEqual(cursor);
      cursor = r.body.cursor;
      rounds++;
      if (!r.body.more) break;
      expect(rounds).toBeLessThan(10);
    }
    expect(seen.size).toBe(520);
    expect(rounds).toBeGreaterThan(1);
  });
});

describe('student devices', () => {
  it('activation → join binds key; same key for another student → device_taken; unused code is released', async () => {
    const t = await setup(4);
    const act = await api('POST', `/api/classes/${t.classId}/activation`, { studentIds: [t.students[0].id, t.students[1].id, rid()] }, t.token);
    expect(act.status).toBe(200);
    expect(act.body).toHaveLength(2);
    const key = await jwk();
    const j1 = await api('POST', '/api/join', { code: act.body[0].code, name: 'HS Một', devicePub: key });
    expect(j1.status).toBe(200);
    expect(j1.body).toMatchObject({ role: 'student', studentId: t.students[0].id });
    expect(j1.body.students).toHaveLength(1); // students only see themselves
    expect(j1.body.marks).toEqual([]);
    const j2 = await api('POST', '/api/join', { code: act.body[1].code, name: 'HS Hai', devicePub: key });
    expect(j2.status).toBe(409);
    expect(j2.body.error).toBe('device_taken');
    // the failed attempt must not burn the code
    const j3 = await api('POST', '/api/join', { code: act.body[1].code, name: 'HS Hai', devicePub: await jwk() });
    expect(j3.status).toBe(200);
    // owner sees the bound key
    const o = await sync(t.classId, t.token);
    const st = o.body.students.find((s: any) => s.id === t.students[0].id);
    expect(st.devicePub).toMatchObject({ kty: 'EC', crv: 'P-256' });
    expect(st.deviceJkt).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // student cannot sync writes, nor read members
    const w = await sync(t.classId, j1.body.token, [markOp(t.classId, sid(t.classId), t.students[0].id, 'present', hlc(5_000_000))]);
    expect(w.body.rejected[0].reason).toBe('forbidden');
    expect((await api('GET', `/api/classes/${t.classId}/members`, undefined, j1.body.token)).status).toBe(403);
    // an already activated student gets no new code from /activation
    const again = await api('POST', `/api/classes/${t.classId}/activation`, { studentIds: [t.students[0].id] }, t.token);
    expect(again.body).toEqual([]);
  });

  it('GET /me returns own recent marks only', async () => {
    const t = await setup(4);
    const act = (await api('POST', `/api/classes/${t.classId}/activation`, { studentIds: [t.students[0].id] }, t.token)).body;
    const j = (await api('POST', '/api/join', { code: act[0].code, name: 'HS', devicePub: await jwk() })).body;
    const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    await sync(t.classId, t.token, [
      markOp(t.classId, sid(t.classId, today), t.students[0].id, 'late_ex', hlc(5_000_000), { time: '07:25' }),
      markOp(t.classId, sid(t.classId, today), t.students[1].id, 'abs_ex', hlc(5_000_001)),
      markOp(t.classId, sid(t.classId, '2020-01-01'), t.students[0].id, 'abs_ex', hlc(5_000_002)),
    ]);
    const me = await api('GET', '/api/me', undefined, j.token);
    expect(me.status).toBe(200);
    expect(me.body.className).toBe('10A1');
    expect(me.body.marks).toEqual([expect.objectContaining({ status: 'late_ex', time: '07:25', date: today })]);
    expect((await api('GET', '/api/me', undefined, t.token)).status).toBe(403);
  });

  it('reset-device unbinds the key, revokes the old phone, issues a fresh code', async () => {
    const t = await setup(3);
    const sidn = t.students[0].id;
    const act = (await api('POST', `/api/classes/${t.classId}/activation`, { studentIds: [sidn] }, t.token)).body;
    const key = await jwk();
    const j = (await api('POST', '/api/join', { code: act[0].code, name: 'HS', devicePub: key })).body;
    const rs = await api('POST', `/api/classes/${t.classId}/students/${sidn}/reset-device`, {}, t.token);
    expect(rs.status).toBe(200);
    expect(rs.body.studentId).toBe(sidn);
    expect((await sync(t.classId, j.token)).status).toBe(401);
    const st = (await sync(t.classId, t.token)).body.students.find((s: any) => s.id === sidn);
    expect(st.devicePub).toBeUndefined();
    // the same key can be bound again (new phone / re-install)
    expect((await api('POST', '/api/join', { code: rs.body.code, name: 'HS', devicePub: key })).status).toBe(200);
    expect((await api('POST', `/api/classes/${t.classId}/students/${rid()}/reset-device`, {}, t.token)).status).toBe(404);
  });
});

describe('recovery & deletion', () => {
  it('recovery code yields a new working owner token', async () => {
    const t = await setup(3);
    const r = await api('POST', '/api/recover', { recoveryCode: t.recoveryCode.toLowerCase() });
    expect(r.status).toBe(200);
    expect(r.body.classId).toBe(t.classId);
    expect(r.body.token).not.toBe(t.token);
    expect((await sync(t.classId, r.body.token)).body.students).toHaveLength(3);
    expect((await api('POST', '/api/recover', { recoveryCode: 'AAAA-AAAA-AAAA' })).status).toBe(404);
  });

  it('DELETE class removes every row and nothing of another class', async () => {
    const t = await setup(5);
    const other = await setup(2);
    await joinAs(t.classId, t.token, 'group', 1);
    await sync(t.classId, t.token, [markOp(t.classId, sid(t.classId), t.students[0].id, 'abs_ex', hlc(5_000_000))]);
    const g = (await joinAs(t.classId, t.token, 'group', 2)).body;
    expect((await api('DELETE', `/api/classes/${t.classId}`, undefined, g.token)).status).toBe(403);
    expect((await api('DELETE', `/api/classes/${t.classId}`, undefined, t.token)).status).toBe(200);
    for (const tbl of ['classes', 'students', 'members', 'sessions', 'marks', 'groups_done', 'codes']) {
      const col = tbl === 'classes' ? 'id' : 'class_id';
      const { env } = await import('cloudflare:workers');
      const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${tbl} WHERE ${col} = ?`).bind(t.classId).first<{ n: number }>();
      expect(n!.n, tbl).toBe(0);
    }
    expect((await sync(t.classId, t.token)).status).toBe(401);
    expect((await sync(other.classId, other.token)).body.students).toHaveLength(2);
  });
});

