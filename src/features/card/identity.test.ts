import { beforeEach, describe, expect, it } from 'vitest';
import { setFetch } from '../../sync/api';
import { db } from '../../db/schema';
import { thumbprint } from '../../lib/qr-crypto';
import { activate, loadIdentity } from './identity';

const resp = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const snapshot = { cursor: 1, more: false, cls: { id: 'CLS0000001', name: '10A1', settings: {}, createdAt: 1, hlc: '1' }, students: [], members: [], sessions: [], marks: [], groupsDone: [], rejected: [] };

beforeEach(async () => { await Promise.all([db.classes.clear(), db.meta.clear(), db.students.clear()]); });

describe('student activation', () => {
  it('sends only the public key + its thumbprint, stores the identity and joins as student', async () => {
    let body: { code: string; devicePub: Record<string, string>; jkt: string } | undefined;
    setFetch((async (_u: unknown, init?: RequestInit) => {
      body = JSON.parse(init!.body as string);
      return resp(200, { classId: 'CLS0000001', token: 'tok', memberId: 'MEM0000001', role: 'student', studentId: 'STU0000001', ...snapshot });
    }) as typeof fetch);
    const r = await activate('ABCD2345');
    expect(r).toEqual({ ok: true, data: { classId: 'CLS0000001' } });
    expect(Object.keys(body!.devicePub).sort()).toEqual(['crv', 'kty', 'x', 'y']); // no private part (`d`), no key_ops
    expect(body!.jkt).toBe(await thumbprint(body!.devicePub as never));
    expect((await db.classes.get('CLS0000001'))?.myRole).toBe('student');
    const id = await loadIdentity('CLS0000001');
    expect(id?.studentId).toBe('STU0000001');
    expect(id?.jkt).toBe(body!.jkt);
  });
  it('maps server refusals to Vietnamese messages and stores nothing', async () => {
    setFetch((async () => resp(409, { error: 'device_taken', message: '' })) as typeof fetch);
    expect((await activate('ABCD2345')).error).toMatch(/đã kích hoạt/);
    setFetch((async () => resp(409, { error: 'already_activated', message: '' })) as typeof fetch);
    expect((await activate('ABCD2345')).error).toMatch(/Mã không đúng/);
    setFetch((async () => { throw new TypeError('offline'); }) as typeof fetch);
    expect((await activate('ABCD2345')).error).toMatch(/Mất kết nối/);
    expect(await loadIdentity('CLS0000001')).toBeUndefined();
  });
});

describe('one key per class (bugs-1.0 #11)', () => {
  it('a second activation does not overwrite the first class key', async () => {
    const reply = (cls: string, stu: string) => resp(200, { classId: cls, token: 't', memberId: 'M', role: 'student', studentId: stu, ...snapshot, cls: { ...snapshot.cls, id: cls } });
    setFetch((async () => reply('CLS0000001', 'STU0000001')) as typeof fetch);
    await activate('ABCD2345');
    setFetch((async () => reply('CLS0000002', 'STU0000002')) as typeof fetch);
    await activate('EFGH2345');
    expect((await loadIdentity('CLS0000001'))?.studentId).toBe('STU0000001');
    expect((await loadIdentity('CLS0000002'))?.studentId).toBe('STU0000002');
  });
  it('migrates the old single key to its own class', async () => {
    await db.meta.put({ key: 'studentKey', value: { classId: 'CLS0000001', studentId: 'OLD', jkt: 'j', token: 't', pair: {} } });
    expect((await loadIdentity('CLS0000009'))).toBeUndefined();
    expect((await loadIdentity('CLS0000001'))?.studentId).toBe('OLD');
    expect(await db.meta.get('studentKey')).toBeUndefined();
  });
});
