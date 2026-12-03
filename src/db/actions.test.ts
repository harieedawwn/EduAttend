import { db } from './schema';
import { setMark, resetClock } from './actions';

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); resetClock(); });

describe('setMark', () => {
  const base = { sessionId: 'C1:2026-12-03:S', studentId: 'S1', classId: 'C1', date: '2026-12-03' };
  it('writes the mark and an outbox op together', async () => {
    const m = await setMark({ ...base, status: 'abs_unex' });
    expect(await db.marks.get(['C1:2026-12-03:S', 'S1'])).toMatchObject({ status: 'abs_unex', hlc: m.hlc });
    const ops = await db.outbox.toArray();
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ kind: 'mark', classId: 'C1' });
  });
  it('a second write replaces the row with a larger hlc and queues another op', async () => {
    const a = await setMark({ ...base, status: 'late_ex', time: '07:18' });
    const b = await setMark({ ...base, status: 'present' });
    expect(b.hlc > a.hlc).toBe(true);
    expect(await db.marks.count()).toBe(1);
    expect(await db.outbox.count()).toBe(2);
  });
  it('persists the clock so a restart keeps ordering', async () => {
    const a = await setMark({ ...base, status: 'present' });
    resetClock();
    const b = await setMark({ ...base, status: 'abs_ex' });
    expect(b.hlc > a.hlc).toBe(true);
  });
});

describe('roster actions', () => {
  it('createClass: tổ N = dãy N, roster order, queues ops', async () => {
    const { createClass } = await import('./actions');
    const people = Array.from({ length: 45 }, (_, i) => ({ name: `  Nguyễn  Phạm Hoàng Bảo Ngọc ${i} `, group: (i % 4) + 1 }));
    const cls = await createClass('10A1', { groups: 4 }, people);
    const st = await db.students.where('classId').equals(cls.id).toArray();
    expect(st).toHaveLength(45);
    const g1 = st.filter((s) => s.group === 1).sort((a, b) => a.order - b.order);
    expect(g1[0]!.seat).toEqual({ col: 0, row: 0, pos: 0 });
    expect(g1[1]!.seat).toEqual({ col: 0, row: 0, pos: 1 });
    expect(g1[2]!.seat).toEqual({ col: 0, row: 1, pos: 0 });
    expect(st[0]!.name).not.toMatch(/\s{2}/);
    expect(cls.settings.desksPerColumn).toBe(6);
    expect(await db.outbox.count()).toBe(46);
  });
  it('update / archive write ops and move seats on tổ change', async () => {
    const { createClass, updateStudent, archiveStudent, addStudent } = await import('./actions');
    const cls = await createClass('A', { groups: 2 }, [{ name: 'An Bình', group: 1 }, { name: 'Cao Dũng', group: 2 }]);
    const [a] = await db.students.where('classId').equals(cls.id).filter((s) => s.group === 1).toArray();
    await updateStudent(a!.id, { group: 2, roleTag: 'to_truong' });
    expect(await db.students.get(a!.id)).toMatchObject({ group: 2, roleTag: 'to_truong', seat: { col: 1, row: 0, pos: 1 } });
    await archiveStudent(a!.id);
    expect((await db.students.get(a!.id))!.archived).toBe(true);
    const n = await addStudent(cls.id, 'Em Hà', 1);
    expect(n.seat).toEqual({ col: 0, row: 0, pos: 0 });
    expect(await db.outbox.count()).toBeGreaterThan(5);
  });
});
