import { describe, expect, it } from 'vitest';
import { exportPub, generateKeyPair, phonePayload, thumbprint, cardPayload } from '../../lib/qr-crypto';
import { judge, type ScanCtx } from './scanLogic';
import type { Mark, Student } from '../../types/attendance';

const CLASS = 'CLASS00001', SID = 'STUD000001', T0 = 1_800_000_000_000;

async function ctx(marks: Mark[] = []) {
  const pair = await generateKeyPair();
  const pub = await exportPub(pair.publicKey);
  const st: Student = { id: SID, classId: CLASS, name: 'Phạm Nguyễn Hoàng Bảo Ngọc', group: 1, order: 0, seat: null, archived: false, hlc: '', devicePub: pub, deviceJkt: await thumbprint(pub), cardToken: 'ABCDEFGHIJKL' };
  const c: ScanCtx = { classId: CLASS, students: new Map([[SID, st]]), marks: new Map(marks.map((m) => [m.studentId, m])), recent: new Map(), now: T0 };
  return { pair, st, c };
}
const mk = (status: Mark['status']): Mark => ({ sessionId: 's', studentId: SID, classId: CLASS, date: '2026-12-03', status, by: 'x', source: 'tap', hlc: 'h' });

describe('scan judge', () => {
  it('valid phone code → ok, repeats within 3 s ignored, then "again" after the mark exists', async () => {
    const { pair, c } = await ctx();
    const raw = await phonePayload(pair.privateKey, CLASS, SID, T0);
    expect((await judge(raw, c)).kind).toBe('ok');
    expect((await judge(raw, { ...c, now: T0 + 1000 })).kind).toBe('ignored');
    c.marks.set(SID, mk('present'));
    expect((await judge(raw, { ...c, now: T0 + 3500 })).kind).toBe('again');
  });
  it('absent student scanned → becomes ok (present overrides)', async () => {
    const { pair, c } = await ctx([mk('abs_unex')]);
    expect((await judge(await phonePayload(pair.privateKey, CLASS, SID, T0), c)).kind).toBe('ok');
  });
  it('expired code and wrong card give errors, errors are deduped too', async () => {
    const { pair, c } = await ctx();
    const old = await phonePayload(pair.privateKey, CLASS, SID, T0 - 120_000);
    expect(await judge(old, c)).toEqual({ kind: 'err', reason: 'expired' });
    expect((await judge(old, { ...c, now: T0 + 500 })).kind).toBe('ignored');
    expect(await judge(cardPayload(CLASS, SID, 'WRONGTOKEN12'), c)).toEqual({ kind: 'err', reason: 'card' });
    expect(await judge(cardPayload(CLASS, SID, 'ABCDEFGHIJKL'), c)).toMatchObject({ kind: 'ok', source: 'card' });
  });
});
