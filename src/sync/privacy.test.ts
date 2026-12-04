// P18 on the app side: Dexie stays plain, the server only ever stores ciphertext; a 1.1 class migrates on the
// owner's first sync and a member device gets K from the owner device (spec v2 §3).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeServer as FS } from './fakeServer';

type Mods = {
  schema: typeof import('../db/schema'); actions: typeof import('../db/actions'); engine: typeof import('./engine');
  share: typeof import('./share'); api: typeof import('./api'); FakeServer: typeof FS; store: typeof import('../crypto/store');
};
let m: Mods;
let server: FS;
const NAME = 'Nguyễn Phạm Hoàng Bảo Ngọc';
const NOTE = 'Sốt cao, mẹ gọi xin phép';
const sid = (c: string) => `${c}:2026-12-03:S`;
const isSealed = (v: unknown) => typeof v === 'string' && v.startsWith('e1:');

beforeAll(async () => {
  vi.stubEnv('VITE_API_BASE', 'https://api.test');
  vi.resetModules();
  const [schema, actions, engine, share, api, fake, store, wrap] = await Promise.all([import('../db/schema'), import('../db/actions'), import('./engine'), import('./share'), import('./api'), import('./fakeServer'), import('../crypto/store'), import('../crypto/wrap')]);
  m = { schema, actions, engine, share, api, FakeServer: fake.FakeServer, store };
  wrap.setKdfIterations(1000);
});
afterAll(() => vi.unstubAllEnvs());

const dbs = new Map<string, InstanceType<Mods['schema']['EduDB']>>();
const use = (name: string) => {
  if (!dbs.has(name)) dbs.set(name, new m.schema.EduDB(`p-${name}-${Math.random()}`));
  m.schema.swapDb(dbs.get(name)!); m.actions.resetClock(); m.store.clearKeyCache();
};
const syncNow = async (id: string) => { await m.engine.syncClass(id, true); await m.engine.settle(); };
const names = () => Array.from({ length: 45 }, (_, i) => ({ name: `${NAME} ${i + 1}`, group: (i % 4) + 1 }));

beforeEach(() => { dbs.clear(); server = new m.FakeServer(); m.api.setFetch(server.fetch as typeof fetch); });

describe('end-to-end encryption on the device', () => {
  it('a new shared class is encrypted on the server and plain on every member device', async () => {
    use('A');
    const cls = await m.actions.createClass('10A1', { groups: 4 }, names());
    const shared = await m.share.shareClass(cls.id);
    expect(shared.ok && shared.data!.recoveryCode).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    expect(m.share.useRecovery.getState().code).toBe(shared.data!.recoveryCode);
    const s0 = (await m.schema.db.students.where('classId').equals(cls.id).sortBy('order'))[0]!;
    await m.actions.markStudent({ sessionId: sid(cls.id), classId: cls.id, date: '2026-12-03', slot: 'S', mode: 'tap', studentId: s0.id, status: 'abs_ex', reasons: ['suc_khoe'], note: NOTE, by: 'A' });
    expect((await m.schema.db.outbox.toArray()).some((o) => o.kind === 'mark' && o.mark.note === NOTE)).toBe(true); // outbox stays plain
    await syncNow(cls.id);
    expect([...server.students.values()].every((r) => isSealed(r.v.name))).toBe(true);
    expect(isSealed(server.cls.get(cls.id)!.v.name)).toBe(true);
    const mark = [...server.marks.values()][0]!.v;
    expect(isSealed(mark.note) && isSealed(mark.reasons) && mark.reason === undefined).toBe(true);

    use('A');
    const inv = await m.share.createInvite(cls.id, { role: 'class' }, 'x');
    use('B');
    expect((await m.share.joinWithCode(inv.data!.code, 'Em Lớp Trưởng')).ok).toBe(true);
    await syncNow(cls.id);
    const b = (await m.schema.db.classes.get(cls.id))!;
    expect(b).toMatchObject({ name: '10A1', enc: true });
    expect((await m.schema.db.students.get(s0.id))!.name).toBe(s0.name);
    expect(await m.schema.db.marks.get([sid(cls.id), s0.id])).toMatchObject({ reasons: ['suc_khoe'], note: NOTE });
    expect([...server.members.values()].map((x) => x.member.name).filter((n) => n && !isSealed(n))).toEqual(['Giáo viên']);
  });

  it('a 1.1 class migrates on the owner\'s first 2.0 sync; the 2.0 member gets K from the owner device', async () => {
    use('A'); // 1.1 era: the class went online in plain text
    const cls = await m.actions.createClass('10A1', { groups: 4 }, names());
    const students = await m.schema.db.students.where('classId').equals(cls.id).toArray();
    const r = await (await server.fetch('https://api.test/api/classes', { method: 'POST', body: JSON.stringify({ cls, students }) })).json();
    await m.actions.markShared(cls.id, r.token, r.memberId);
    use('B');
    expect((await m.share.joinWithCode(server.invite(cls.id, 'class'), 'Em Lớp Trưởng')).ok).toBe(true);
    await syncNow(cls.id);

    use('A');
    const s0 = students[0]!;
    await m.actions.markStudent({ sessionId: sid(cls.id), classId: cls.id, date: '2026-12-03', slot: 'S', mode: 'tap', studentId: s0.id, status: 'abs_ex', reason: 'om', note: NOTE, by: 'A' });
    await syncNow(cls.id); // first 2.0 sync of the owner: claim, re-upload, new recovery code shown
    expect(server.enc.has(cls.id)).toBe(true);
    expect(server.plainLeft(cls.id)).toBe(0);
    expect(m.share.useRecovery.getState().code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    expect((await m.schema.db.students.get(s0.id))!.name).toBe(s0.name); // still readable here

    use('B'); // no key yet: asks, waits, keeps working locally
    await syncNow(cls.id);
    expect((await m.schema.db.classes.get(cls.id))!.keyWait).toBe(true);
    use('A'); await syncNow(cls.id); // owner device answers the request
    use('B'); await syncNow(cls.id);
    expect((await m.schema.db.classes.get(cls.id))).toMatchObject({ enc: true, keyWait: false });
    expect(await m.schema.db.marks.get([sid(cls.id), s0.id])).toMatchObject({ reasons: ['suc_khoe'], note: NOTE });
    await m.actions.markStudent({ sessionId: sid(cls.id), classId: cls.id, date: '2026-12-03', slot: 'S', mode: 'tap', studentId: students[1]!.id, status: 'late_ex', note: 'Kẹt xe ở cầu', by: 'B' });
    await syncNow(cls.id);
    expect(isSealed(server.marks.get(`${sid(cls.id)}|${students[1]!.id}`)!.v.note)).toBe(true);
    expect(server.plainLeft(cls.id)).toBe(0);
  });
});
