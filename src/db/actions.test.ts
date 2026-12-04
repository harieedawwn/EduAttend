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

describe('session actions', () => {
  it('markStudent creates the session once, close/reopen queue ops, groupDone, renumber', async () => {
    const a = await import('./actions');
    const cls = await a.createClass('10A1', { groups: 2 }, [{ name: 'An', group: 1 }, { name: 'Bình', group: 1 }, { name: 'Chi', group: 2 }]);
    const st = (await db.students.where('classId').equals(cls.id).toArray()).sort((x, y) => x.order - y.order);
    const base = { sessionId: `${cls.id}:2026-12-03:S`, classId: cls.id, date: '2026-12-03', slot: 'S' as const, mode: 'tap' as const };
    await db.outbox.clear();
    await a.markStudent({ ...base, studentId: st[0]!.id, status: 'abs_unex' });
    await a.markStudent({ ...base, studentId: st[1]!.id, status: 'late_ex', time: '07:18' });
    expect(await db.sessions.count()).toBe(1);
    expect((await db.outbox.toArray()).map((o) => o.kind).sort()).toEqual(['mark', 'mark', 'session']);
    const closed = await a.closeSession(cls.id, '2026-12-03', 'S', 'tap', 'M1');
    expect(closed).toMatchObject({ status: 'closed', closedBy: 'M1' });
    expect(closed.closedAt).toBeGreaterThan(0);
    await a.reopenSession(closed.id);
    const re = await db.sessions.get(closed.id);
    expect(re?.status).toBe('open');
    expect(re?.closedAt).toBeUndefined();
    await a.setGroupDone(cls.id, '2026-12-03', 'S', 'group', 2, true);
    expect(await db.groupsDone.get([closed.id, 2])).toMatchObject({ done: true });
    // "Đánh lại STT theo ABC": by tên, then họ
    await a.updateStudent(st[0]!.id, { name: 'Nguyễn Văn Chi' });
    await a.renumberByName(cls.id);
    const byOrder = (await db.students.where('classId').equals(cls.id).sortBy('order')).map((x) => x.name);
    expect(byOrder).toEqual(['Bình', 'Chi', 'Nguyễn Văn Chi']);
  });
});

describe('closed sessions are locked (bugs-1.0 #2)', () => {
  it('markStudent refuses while closed; reopen allows it; closing again keeps who closed', async () => {
    const { markStudent, closeSession, reopenSession } = await import('./actions');
    const i = { sessionId: 'C1:2026-12-03:S', studentId: 'S1', classId: 'C1', date: '2026-12-03', slot: 'S' as const, mode: 'tap' as const };
    expect(await markStudent({ ...i, status: 'abs_ex' })).not.toBeNull();
    await closeSession('C1', '2026-12-03', 'S', 'tap', 'owner1');
    expect(await markStudent({ ...i, status: 'abs_unex', by: 'class1' })).toBeNull();
    expect((await db.marks.get([i.sessionId, 'S1']))!.status).toBe('abs_ex');
    await reopenSession(i.sessionId);
    expect(await markStudent({ ...i, status: 'abs_unex', by: 'class1' })).not.toBeNull();
    await closeSession('C1', '2026-12-03', 'S', 'tap', 'class1');
    expect(await db.sessions.get(i.sessionId)).toMatchObject({ status: 'closed', closedBy: 'class1' });
    expect((await db.marks.get([i.sessionId, 'S1']))!).toMatchObject({ status: 'abs_unex', by: 'class1' });
  });
});

describe('limits and settings (bugs-1.0 #3, #4)', () => {
  it('names are cut to 100 characters, class names to 40', async () => {
    const { createClass, addStudent } = await import('./actions');
    const cls = await createClass('L'.repeat(60), {}, [{ name: 'Nguyễn '.repeat(30), group: 1 }]);
    expect(cls.name.length).toBeLessThanOrEqual(40);
    expect((await db.students.where('classId').equals(cls.id).first())!.name.length).toBeLessThanOrEqual(100);
    expect((await addStudent(cls.id, 'Đặng '.repeat(40), 1)).name.length).toBeLessThanOrEqual(100);
  });
  it('updateClassSettings changes mainSlot and queues a class op; removeClassFromDevice clears everything local', async () => {
    const { createClass, updateClassSettings, removeClassFromDevice, markStudent } = await import('./actions');
    const cls = await createClass('10A1', {}, [{ name: 'An Bình', group: 1 }]);
    await updateClassSettings(cls.id, { mainSlot: 'C' });
    expect((await db.classes.get(cls.id))!.settings.mainSlot).toBe('C');
    expect((await db.outbox.toArray()).some((o) => o.kind === 'class' && o.cls.settings.mainSlot === 'C')).toBe(true);
    const s = (await db.students.where('classId').equals(cls.id).first())!;
    await markStudent({ sessionId: `${cls.id}:2026-12-03:S`, classId: cls.id, date: '2026-12-03', slot: 'S', mode: 'tap', studentId: s.id, status: 'abs_ex' });
    await removeClassFromDevice(cls.id);
    for (const t of [db.classes, db.students, db.sessions, db.marks, db.outbox]) expect(await t.count()).toBe(0);
  });
});

describe('2.0 data (P17)', () => {
  it('setMark writes reasons plus the legacy mirror; a lone 1.1 reason is lifted to reasons', async () => {
    const base = { sessionId: 'C1:2026-12-03:S', studentId: 'S1', classId: 'C1', date: '2026-12-03' };
    const a = await setMark({ ...base, status: 'abs_ex', reasons: ['viec_truong', 'co_don'], note: '  Đi thi   học sinh giỏi  ' });
    expect(a).toMatchObject({ reasons: ['viec_truong', 'co_don'], reason: 'khac', note: 'Đi thi học sinh giỏi' });
    const b = await setMark({ ...base, studentId: 'S2', status: 'abs_ex', reason: 'om' });
    expect(b).toMatchObject({ reasons: ['suc_khoe'], reason: 'om' });
    const c = await setMark({ ...base, studentId: 'S3', status: 'abs_ex', reasons: ['suc_khoe', 'gia_dinh'], note: 'x'.repeat(90) });
    expect(c.reason).toBe('om');
    expect(c.note).toHaveLength(60);
    const d = await setMark({ ...base, studentId: 'S4', status: 'present' });
    expect(d.reasons).toBeUndefined();
    expect(d.reason).toBeUndefined();
  });

  it('createClass stamps enrolledAt; archive asks a date and restore clears it', async () => {
    const { createClass, archiveStudent } = await import('./actions');
    const cls = await createClass('10A1', {}, [{ name: 'Lê Văn Đức', group: 1 }]);
    expect(cls.settings).toMatchObject({ view: 'list', schoolYearStart: '09-05', sem2Start: '01-18', yearEnd: '05-31' });
    const [s] = await db.students.where('classId').equals(cls.id).toArray();
    expect(s!.enrolledAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await archiveStudent(s!.id, true, '2026-12-10');
    expect(await db.students.get(s!.id)).toMatchObject({ archived: true, archivedAt: '2026-12-10', seat: null });
    await archiveStudent(s!.id, false);
    const back = await db.students.get(s!.id);
    expect(back!.archived).toBe(false);
    expect(back!.archivedAt).toBeUndefined();
  });

  it('setHoliday makes a holiday session on the main slot, locks marking, and reopen clears it', async () => {
    const { createClass, setHoliday, markStudent, reopenSession } = await import('./actions');
    const cls = await createClass('10A1', { mainSlot: 'C' }, [{ name: 'A', group: 1 }]);
    const s = await setHoliday(cls.id, '2026-12-08');
    expect(s).toMatchObject({ slot: 'C', status: 'holiday' });
    const [st] = await db.students.where('classId').equals(cls.id).toArray();
    const m = await markStudent({ sessionId: s!.id, studentId: st!.id, classId: cls.id, date: '2026-12-08', status: 'abs_unex', slot: 'C', mode: 'tap' });
    expect(m).toBeNull();
    await reopenSession(s!.id);
    expect((await db.sessions.get(s!.id))!.status).toBe('open');
  });

  it('Dexie upgrade 2 → 3 backfills enrolledAt and archivedAt and turns view map into list', async () => {
    const { EduDB } = await import('./schema');
    const { default: Dexie } = await import('dexie');
    const name = `upg${Math.random()}`;
    const old = new Dexie(name);
    old.version(2).stores({ classes: 'id', students: 'id, classId, [classId+group]', members: 'id, classId', sessions: 'id, classId, [classId+date]', marks: '[sessionId+studentId], sessionId, [classId+date], studentId', groupsDone: '[sessionId+group], sessionId', outbox: 'opId, classId, createdAt', meta: 'key', failedOps: 'opId, classId' });
    const t = Date.UTC(2026, 8, 5, 5);
    const hlcAt = (ms: number) => `${ms.toString(36).padStart(9, '0')}.000.d`;
    await old.table('classes').put({ id: 'C1', name: '10A1', settings: { view: 'map' }, createdAt: t, hlc: '', myRole: 'owner', cursor: 0 });
    await old.table('students').bulkPut([
      { id: 'a', classId: 'C1', name: 'A', group: 1, order: 0, seat: null, archived: false, hlc: '' },
      { id: 'b', classId: 'C1', name: 'B', group: 1, order: 1, seat: null, archived: true, hlc: hlcAt(Date.UTC(2026, 10, 20, 5)) },
    ]);
    old.close();
    const next = new EduDB(name);
    const [a, b] = (await next.students.toArray()).sort((x, y) => x.order - y.order);
    expect(a!.enrolledAt).toBe('2026-09-05');
    expect(a!.archivedAt).toBeUndefined();
    expect(b!.archivedAt).toBe('2026-11-20');
    expect((await next.classes.get('C1'))!.settings.view).toBe('list');
    next.close();
  });
});

describe('app settings (P17)', () => {
  it('fontScale defaults to 1 and only accepts 1.15; school header round-trips', async () => {
    const a = await import('./appSettings');
    expect(await a.getFontScale()).toBe(1);
    await a.setFontScale(1.15);
    expect(await a.getFontScale()).toBe(1.15);
    expect(await a.getSchool()).toEqual({ donViChuQuan: '', tenTruong: '' });
    await a.setSchool({ donViChuQuan: 'Sở GD&ĐT Đà Nẵng', tenTruong: 'THPT Nguyễn Thị Minh Khai', diaDanh: 'Đà Nẵng' });
    expect((await a.getSchool()).tenTruong).toBe('THPT Nguyễn Thị Minh Khai');
  });
});

describe('markRange (P21)', () => {
  const setup = async () => {
    const { createClass } = await import('./actions');
    const cls = await createClass('10A1', {}, [{ name: 'Nguyễn Phạm Hoàng Bảo Ngọc', group: 1 }, { name: 'Lê Văn Bình', group: 1 }]);
    const st = (await db.students.where('classId').equals(cls.id).toArray()).sort((a, b) => a.order - b.order);
    return { cls, a: st[0]!, b: st[1]! };
  };
  it('Thu 03/12 → Tue 08/12: 5 school days, Sunday skipped, one mark each with reasons + note', async () => {
    const { markRange } = await import('./actions');
    const { cls, a } = await setup();
    const r = await markRange({ classId: cls.id, studentId: a.id, from: '2026-12-03', to: '2026-12-08', status: 'abs_ex', reasons: ['suc_khoe', 'gia_dinh'], note: 'sốt' });
    expect(r.marks.map((m) => m.date)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08']);
    const rows = await db.marks.where('studentId').equals(a.id).toArray();
    expect(rows).toHaveLength(5);
    expect(rows.every((m) => m.status === 'abs_ex' && m.reasons?.join() === 'suc_khoe,gia_dinh' && m.reason === 'om' && m.note === 'sốt')).toBe(true);
    expect((await db.sessions.where('classId').equals(cls.id).toArray()).every((s) => s.status === 'open')).toBe(true);
  });
  it('skips holiday days and closed buổi; undo puts every day back', async () => {
    const { markRange, undoRange, setHoliday, closeSession, markStudent } = await import('./actions');
    const { cls, a, b } = await setup();
    await setHoliday(cls.id, '2026-12-04');
    await closeSession(cls.id, '2026-12-05', 'S', 'tap');
    await markStudent({ sessionId: `${cls.id}:2026-12-07:S`, classId: cls.id, date: '2026-12-07', slot: 'S', mode: 'tap', studentId: a.id, status: 'late_ex', time: '07:30' });
    const r = await markRange({ classId: cls.id, studentId: a.id, from: '2026-12-03', to: '2026-12-08', status: 'abs_unex' });
    expect(r.marks.map((m) => m.date)).toEqual(['2026-12-03', '2026-12-07', '2026-12-08']);
    expect(r.skipped).toBe(1);
    await undoRange(r);
    const mine = await db.marks.where('studentId').equals(a.id).toArray();
    expect(mine.filter((m) => m.status !== 'present').map((m) => [m.date, m.status])).toEqual([['2026-12-07', 'late_ex']]);
    expect(mine.find((m) => m.date === '2026-12-07')?.time).toBe('07:30');
    expect(await db.marks.where('studentId').equals(b.id).count()).toBe(0); // other students untouched
  });
});

describe('editCells (P22 Sổ chuyên cần)', () => {
  const setup = async () => {
    const { createClass } = await import('./actions');
    const cls = await createClass('10A1', {}, [{ name: 'Nguyễn Phạm Hoàng Bảo Ngọc', group: 1 }, { name: 'Lê Văn Bình', group: 1 }]);
    const st = (await db.students.where('classId').equals(cls.id).toArray()).sort((a, b) => a.order - b.order);
    return { cls, a: st[0]!, b: st[1]! };
  };
  it('edits a closed buổi in place, fills a past empty day as closed, skips Sunday / holiday / future; undo restores', async () => {
    const { editCells, undoRange, closeSession, markStudent, setHoliday } = await import('./actions');
    const { cls, a, b } = await setup();
    await markStudent({ sessionId: `${cls.id}:2026-12-01:S`, classId: cls.id, date: '2026-12-01', slot: 'S', mode: 'tap', studentId: a.id, status: 'abs_ex', reasons: ['suc_khoe'] });
    await closeSession(cls.id, '2026-12-01', 'S', 'tap');
    await setHoliday(cls.id, '2026-12-03');
    const r = await editCells(cls.id, [
      { studentId: a.id, date: '2026-12-01', status: 'abs_unex' }, // closed: edited, reasons kept (still nghỉ)
      { studentId: b.id, date: '2026-12-02', status: 'late_unex' }, // no session yet: created closed
      { studentId: a.id, date: '2026-12-03', status: 'abs_unex' }, // holiday
      { studentId: a.id, date: '2026-11-29', status: 'abs_unex' }, // Sunday
      { studentId: a.id, date: '2026-12-09', status: 'abs_unex' }, // future
      { studentId: b.id, date: '2026-12-01', status: 'present' }, // unchanged: nothing written
    ], 'M1', '2026-12-04');
    expect(r.marks.map((m) => [m.date, m.status, m.by, m.source])).toEqual([['2026-12-01', 'abs_unex', 'M1', 'bulk'], ['2026-12-02', 'late_unex', 'M1', 'bulk']]);
    expect(r.skipped).toBe(3);
    expect((await db.marks.get([`${cls.id}:2026-12-01:S`, a.id]))?.reasons).toEqual(['suc_khoe']);
    expect((await db.sessions.get(`${cls.id}:2026-12-02:S`))?.status).toBe('closed');
    await undoRange(r);
    expect((await db.marks.get([`${cls.id}:2026-12-01:S`, a.id]))?.status).toBe('abs_ex');
    expect((await db.marks.get([`${cls.id}:2026-12-02:S`, b.id]))?.status).toBe('present');
  });
});
