// P17: data model 2.0 on the wire. A 1.1 client sends the old shapes, a 2.0 client the new ones; neither may lose the other's fields.
import { describe, expect, it } from 'vitest';
import { hlc, joinAs, markOp, setup, sid, sync } from './helpers';

const studentOp = (classId: string, s: object, h: string) => ({
  opId: crypto.randomUUID(), classId, createdAt: Date.now(), kind: 'student', student: { ...s, classId, hlc: h },
});
const sessionOp = (classId: string, date: string, status: string, h: string) => ({
  opId: crypto.randomUUID(), classId, createdAt: Date.now(), kind: 'session',
  session: { id: sid(classId, date), classId, date, slot: 'S', mode: 'tap', status, hlc: h },
});

describe('2.0 student dates', () => {
  it('enrolledAt / archivedAt round-trip; a 1.1 rewrite of the row keeps them', async () => {
    const t = await setup(3);
    const s0 = t.students[0]!;
    const v2 = studentOp(t.classId, { ...s0, enrolledAt: '2026-09-05', archived: true, archivedAt: '2026-12-10' }, hlc(5_000_000));
    expect((await sync(t.classId, t.token, [v2])).body.rejected).toEqual([]);
    let row = (await sync(t.classId, t.token)).body.students.find((x: any) => x.id === s0.id);
    expect(row).toMatchObject({ archived: true, enrolledAt: '2026-09-05', archivedAt: '2026-12-10' });

    // 1.1 client renames the student: no 2.0 fields on the wire, newer hlc
    const v11 = studentOp(t.classId, { ...s0, name: 'Tên mới', archived: true }, hlc(6_000_000));
    await sync(t.classId, t.token, [v11]);
    row = (await sync(t.classId, t.token)).body.students.find((x: any) => x.id === s0.id);
    expect(row).toMatchObject({ name: 'Tên mới', enrolledAt: '2026-09-05', archivedAt: '2026-12-10' });

    // restoring the student clears the leaving date
    await sync(t.classId, t.token, [studentOp(t.classId, { ...s0, enrolledAt: '2026-09-05', archived: false }, hlc(7_000_000))]);
    row = (await sync(t.classId, t.token)).body.students.find((x: any) => x.id === s0.id);
    expect(row.archived).toBe(false);
    expect(row.archivedAt).toBeUndefined();
  });

  it('bad dates are rejected for that op only', async () => {
    const t = await setup(2);
    const r = await sync(t.classId, t.token, [studentOp(t.classId, { ...t.students[0]!, enrolledAt: '10/09/2026' }, hlc(5_000_000))]);
    expect(r.body.rejected).toHaveLength(1);
  });

  it('a 1.1 student row never gets 2.0 fields it did not have', async () => {
    const t = await setup(2);
    const row = (await sync(t.classId, t.token)).body.students[0];
    expect(row.enrolledAt).toBeUndefined();
    expect(row.archivedAt).toBeUndefined();
  });
});

describe('2.0 marks', () => {
  it('reasons + note round-trip next to the legacy reason; a 1.1 mark has none', async () => {
    const t = await setup(3);
    const [a, b] = t.students;
    const sId = sid(t.classId);
    const v2 = markOp(t.classId, sId, a!.id, 'abs_ex', hlc(5_000_000), { reason: 'om', reasons: ['suc_khoe', 'co_don'], note: 'Sốt, có giấy bác sĩ' });
    const v11 = markOp(t.classId, sId, b!.id, 'abs_ex', hlc(5_000_001), { reason: 'gia_dinh' });
    expect((await sync(t.classId, t.token, [v2, v11])).body.rejected).toEqual([]);
    const marks = (await sync(t.classId, t.token)).body.marks;
    expect(marks.find((m: any) => m.studentId === a!.id)).toMatchObject({ reason: 'om', reasons: ['suc_khoe', 'co_don'], note: 'Sốt, có giấy bác sĩ' });
    const old = marks.find((m: any) => m.studentId === b!.id);
    expect(old.reason).toBe('gia_dinh');
    expect(old.reasons).toBeUndefined();
    expect(old.note).toBeUndefined();
  });

  it('a newer 1.1 write replaces the whole mark, including reasons (no stale chips)', async () => {
    const t = await setup(2);
    const sId = sid(t.classId), id = t.students[0]!.id;
    await sync(t.classId, t.token, [markOp(t.classId, sId, id, 'abs_ex', hlc(5_000_000), { reason: 'om', reasons: ['suc_khoe'] })]);
    await sync(t.classId, t.token, [markOp(t.classId, sId, id, 'abs_unex', hlc(5_000_100))]);
    const m = (await sync(t.classId, t.token)).body.marks[0];
    expect(m).toMatchObject({ status: 'abs_unex' });
    expect(m.reasons).toBeUndefined();
  });

  it('rejects unknown codes, duplicates, too many chips and a 61-char note', async () => {
    const t = await setup(2);
    const sId = sid(t.classId), id = t.students[0]!.id;
    const bad = [
      { reasons: ['nope'] }, { reasons: ['khac', 'khac'] }, { reasons: 'khac' },
      { reasons: ['co_don', 'gia_dinh', 'suc_khoe', 'viec_truong', 'thoi_tiet', 'khac', 'ket_xe'] },
      { note: 'x'.repeat(61) },
    ];
    const r = await sync(t.classId, t.token, bad.map((e, i) => markOp(t.classId, sId, id, 'abs_ex', hlc(5_000_000 + i), e)));
    expect(r.body.rejected).toHaveLength(bad.length);
    expect((await sync(t.classId, t.token, [markOp(t.classId, sId, id, 'abs_ex', hlc(6_000_000), { reasons: ['ngu_quen'], note: 'x'.repeat(60) })])).body.rejected).toEqual([]);
  });
});

describe('holiday sessions', () => {
  it('owner can set and clear a holiday; it is stored and pulled with status holiday', async () => {
    const t = await setup(2);
    expect((await sync(t.classId, t.token, [sessionOp(t.classId, '2026-12-08', 'holiday', hlc(5_000_000))])).body.rejected).toEqual([]);
    let s = (await sync(t.classId, t.token)).body.sessions[0];
    expect(s).toMatchObject({ status: 'holiday', date: '2026-12-08' });
    expect(s.closedAt).toBeUndefined();
    await sync(t.classId, t.token, [sessionOp(t.classId, '2026-12-08', 'open', hlc(5_000_100))]);
    s = (await sync(t.classId, t.token)).body.sessions[0];
    expect(s.status).toBe('open');
  });

  it('a tổ trưởng cannot declare a holiday', async () => {
    const t = await setup(4);
    const g = await joinAs(t.classId, t.token, 'group', 1);
    const r = await sync(t.classId, g.body.token, [sessionOp(t.classId, '2026-12-08', 'holiday', hlc(5_000_000))]);
    expect(r.body.rejected[0]?.reason).toBe('forbidden');
  });

  it('unknown session statuses are still rejected', async () => {
    const t = await setup(2);
    expect((await sync(t.classId, t.token, [sessionOp(t.classId, '2026-12-08', 'weird', hlc(5_000_000))])).body.rejected).toHaveLength(1);
  });
});

describe('class settings', () => {
  it('unknown settings fields (sem2Start, yearEnd, view group) survive a round trip', async () => {
    const t = await setup(2);
    const cls = { id: t.classId, name: '10A1', settings: { mode: 'tap', view: 'group', groups: 4, sem2Start: '01-18', yearEnd: '05-31', schoolYearStart: '09-05', futureField: { a: 1 } }, hlc: hlc(9_000_000) };
    await sync(t.classId, t.token, [{ opId: crypto.randomUUID(), classId: t.classId, createdAt: 1, kind: 'class', cls }]);
    expect((await sync(t.classId, t.token)).body.cls.settings).toEqual(cls.settings);
  });
});
