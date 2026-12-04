// Two devices, one class, one fake server: offline edits on both sides converge after sync (P06 done-when).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mark } from '../types/attendance';
import type { FakeServer as FS } from './fakeServer';

type Mods = {
  schema: typeof import('../db/schema'); actions: typeof import('../db/actions');
  engine: typeof import('./engine'); share: typeof import('./share'); api: typeof import('./api'); FakeServer: typeof FS;
  store: typeof import('../crypto/store'); wrap: typeof import('../crypto/wrap');
};
let m: Mods;
let server: FS;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sid = (c: string) => `${c}:2026-12-03:S`;

beforeAll(async () => {
  vi.stubEnv('VITE_API_BASE', 'https://api.test');
  vi.resetModules();
  const [schema, actions, engine, share, api, fake, store, wrap] = await Promise.all([import('../db/schema'), import('../db/actions'), import('./engine'), import('./share'), import('./api'), import('./fakeServer'), import('../crypto/store'), import('../crypto/wrap')]);
  m = { schema, actions, engine, share, api, FakeServer: fake.FakeServer, store, wrap };
  wrap.setKdfIterations(1000);
});
afterAll(() => vi.unstubAllEnvs());

/** Make `name` the active device (own IndexedDB + own clock). */
const dbs = new Map<string, InstanceType<Mods['schema']['EduDB']>>();
const use = (name: string) => {
  if (!dbs.has(name)) dbs.set(name, new m.schema.EduDB(`test-${name}-${Math.random()}`));
  m.schema.swapDb(dbs.get(name)!); m.actions.resetClock(); m.store.clearKeyCache(); // each phone has its own keys
};

beforeEach(() => { dbs.clear(); server = new m.FakeServer(); m.api.setFetch(server.fetch as typeof fetch); });

async function teacherWithClass() {
  use('A');
  const names = Array.from({ length: 45 }, (_, i) => ({ name: `Nguyễn Phạm Hoàng Bảo Ngọc ${i + 1}`, group: (i % 4) + 1 }));
  const cls = await m.actions.createClass('10A1', { groups: 4 }, names);
  const r = await m.share.shareClass(cls.id);
  expect(r.ok).toBe(true);
  await m.engine.syncClass(cls.id, true);
  await m.engine.settle();
  return cls.id;
}

async function join(device: string, classId: string, role: 'class' | 'group', group?: number) {
  use('A'); // the owner device makes the code and wraps the class key with it (P18)
  const inv = await m.share.createInvite(classId, role === 'group' ? { role, group: group! } : { role }, 'x');
  expect(inv.ok).toBe(true);
  const code = inv.data!.code;
  use(device);
  const r = await m.share.joinWithCode(code, 'Em Lớp Trưởng');
  expect(r.ok).toBe(true);
  return (await m.schema.db.classes.get(classId))!;
}

const markOf = (classId: string, studentId: string, status: Mark['status'], by: string) =>
  m.actions.markStudent({ sessionId: sid(classId), classId, date: '2026-12-03', slot: 'S', mode: 'tap', studentId, status, by });

describe('sync between devices', () => {
  it('shares a class, joins on a second phone and receives the whole roster', async () => {
    const id = await teacherWithClass();
    expect(server.students.size).toBe(45);
    const b = await join('B', id, 'class');
    expect(b.myRole).toBe('class');
    expect(await m.schema.db.students.where('classId').equals(id).count()).toBe(45);
    expect(b.name).toBe('10A1');
  });

  it('two phones mark the same session offline → identical state after syncing (later write wins)', async () => {
    const id = await teacherWithClass();
    await join('B', id, 'class');
    use('A');
    const ids = (await m.schema.db.students.where('classId').equals(id).sortBy('order')).map((s) => s.id);
    server.offline = true; // airplane mode on both
    use('A'); await markOf(id, ids[0]!, 'abs_ex', 'A'); await markOf(id, ids[1]!, 'late_unex', 'A');
    await m.engine.syncClass(id, true);
    expect(await m.schema.db.outbox.where('classId').equals(id).count()).toBeGreaterThan(0); // nothing lost, still queued
    await wait(5);
    use('B'); await markOf(id, ids[0]!, 'abs_unex', 'B'); await markOf(id, ids[2]!, 'abs_ex', 'B');
    server.offline = false;
    for (const d of ['A', 'B', 'A']) { use(d); await m.engine.syncClass(id, true); }
    const snap = async (d: string) => { use(d); return (await m.schema.db.marks.toArray()).map((x) => `${x.studentId}:${x.status}`).sort(); };
    const a = await snap('A'), b = await snap('B');
    expect(a).toEqual(b);
    expect(a).toContain(`${ids[0]}:abs_unex`); // B wrote later
    expect(a).toContain(`${ids[1]}:late_unex`);
    expect(a).toContain(`${ids[2]}:abs_ex`);
    use('A'); expect(await m.schema.db.outbox.count()).toBe(0);
  });

  it('chunks the outbox by 40 and keeps going', async () => {
    const id = await teacherWithClass();
    const ids = (await m.schema.db.students.where('classId').equals(id).toArray()).map((s) => s.id);
    server.offline = true;
    for (const s of ids) await markOf(id, s, 'abs_ex', 'A');
    expect(await m.schema.db.outbox.count()).toBeGreaterThan(45);
    server.offline = false; server.calls = 0;
    await m.engine.syncClass(id, true);
    expect(server.calls).toBeGreaterThanOrEqual(2); // 46+ ops → at least two requests of ≤ 40
    expect(await m.schema.db.outbox.count()).toBe(0);
    expect(server.marks.size).toBe(45);
  });

  it('a tổ trưởng cannot mark another tổ: the op is rejected and leaves the queue', async () => {
    const id = await teacherWithClass();
    const b = await join('B', id, 'group', 2);
    expect(b.myGroup).toBe(2);
    const all = await m.schema.db.students.where('classId').equals(id).toArray();
    const mine = all.find((s) => s.group === 2)!, other = all.find((s) => s.group === 3)!;
    await markOf(id, mine.id, 'abs_ex', b.myMemberId!);
    await markOf(id, other.id, 'abs_ex', b.myMemberId!);
    await m.engine.syncClass(id, true);
    expect([...server.marks.values()].map((r) => r.v.studentId)).toEqual([mine.id]);
    expect(await m.schema.db.outbox.count()).toBe(0);
    // bugs-1.0 #4: the refused op is kept for the user, not deleted silently
    const failed = await m.schema.db.failedOps.toArray();
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ kind: 'mark', reason: expect.any(String) });
    // "Thử lại" puts it back in the outbox, "Bỏ" forgets it
    await m.actions.retryFailedOps(id);
    expect(await m.schema.db.failedOps.count()).toBe(0);
    expect(await m.schema.db.outbox.count()).toBe(1);
    await m.engine.syncClass(id, true);
    expect(await m.schema.db.failedOps.count()).toBe(1);
    await m.actions.discardFailedOps(id);
    expect(await m.schema.db.failedOps.count()).toBe(0);
  });

  it('a revoked device is told so, stops syncing, and keeps its local data', async () => {
    const id = await teacherWithClass();
    const b = await join('B', id, 'class');
    server.revoke(b.myMemberId!);
    use('B');
    await markOf(id, (await m.schema.db.students.toArray())[0]!.id, 'abs_ex', b.myMemberId!);
    await m.engine.syncClass(id, true);
    expect((await m.schema.db.classes.get(id))!.lostAccess).toBe(true);
    const calls = server.calls;
    await m.engine.syncClass(id, true);
    expect(server.calls).toBe(calls); // no more requests
    expect(await m.schema.db.students.count()).toBe(45);
  });

  it('network errors back off and the queue survives', async () => {
    const id = await teacherWithClass();
    server.offline = true;
    await markOf(id, (await m.schema.db.students.toArray())[0]!.id, 'abs_ex', 'A');
    await m.engine.syncClass(id, true);
    expect(m.engine.useSyncUi.getState().failing).toContain(id);
    expect(await m.schema.db.outbox.count()).toBe(2); // session + mark
    const calls = server.calls;
    await m.engine.syncClass(id); // inside the backoff window: no request
    expect(server.calls).toBe(calls);
    server.offline = false;
    await m.engine.syncClass(id, true);
    expect(await m.schema.db.outbox.count()).toBe(0);
    expect(m.engine.useSyncUi.getState().failing).not.toContain(id);
    expect(m.engine.backoffDelay(1)).toBe(2000);
    expect(m.engine.backoffDelay(20)).toBe(300000);
  });

  it('a malformed op the server answers 400 to is isolated and dropped; the rest still goes through', async () => {
    const id = await teacherWithClass();
    const ids = (await m.schema.db.students.where('classId').equals(id).toArray()).map((x) => x.id);
    server.offline = true;
    for (const sId of ids.slice(0, 10)) await markOf(id, sId, 'abs_ex', 'A');
    const poison = (await m.schema.db.outbox.toArray()).find((o) => o.kind === 'mark')!;
    server.offline = false;
    m.api.setFetch((async (u: RequestInfo | URL, init?: RequestInit) => {
      if (String(init?.body).includes(poison.opId)) return new Response(JSON.stringify({ error: 'bad_request', message: 'x' }), { status: 400 });
      return server.fetch(u, init);
    }) as typeof fetch);
    await m.engine.syncClass(id, true);
    expect(await m.schema.db.outbox.count()).toBe(0);
    expect(server.marks.size).toBe(9);
  });
});
