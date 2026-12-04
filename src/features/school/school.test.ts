import { beforeEach, describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { buildWeekWorkbook, type EaMeta } from '../report/xlsx/weekWorkbook';
import { readMeta } from './readMeta';
import { buildSchoolWorkbook, groupMetas } from './schoolWorkbook';
import { sample } from '../report/xlsx/attendanceWorkbook.test';
import { db } from '../../db/schema';
import { buildBackup, parseBackup } from '../../db/backup';
import { closeYear, createClass, markStudent, mergeBackup, resetClock, setMark } from '../../db/actions';

const names = (n: number) => Array.from({ length: n }, (_, i) => ({ name: i % 5 === 0 ? 'Nguyễn Phạm Hoàng Bảo Ngọc' : `Học sinh ${i + 1}`, group: (i % 4) + 1 }));
const metaFor = (name: string, week = '2026-W50', i = 0): EaMeta => ({
  v: 1, classId: `c${name}${i}`, className: name, grade: Number(name.slice(0, 2)), week,
  days: ['2026-12-07', '2026-12-08', '2026-12-09'].map((date, k) => ({ date, slot: 'S', enrolled: 40 + (i % 5), present: 38, P: k % 2, K: 1, T: 2 })),
});

describe('readMeta', () => {
  it('reads the meta of a real M3 file and skips a foreign xlsx', () => {
    const s = sample();
    const ok = readMeta(buildWeekWorkbook({ ...s, ref: '2026-12-08' }));
    expect('meta' in ok && ok.meta.className).toBe(s.cls.name);
    const foreign = zipSync({ 'xl/workbook.xml': strToU8('<workbook><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>') });
    expect(readMeta(foreign)).toMatchObject({ skip: expect.stringContaining('không phải Báo cáo') });
    expect(readMeta(strToU8('not a zip'))).toMatchObject({ skip: expect.any(String) });
  });
});

describe('school merge', () => {
  it('30 M3 files across khối 6–9 + one foreign xlsx', () => {
    const items: { name: string; meta?: EaMeta; skip?: string }[] = [];
    for (let i = 0; i < 30; i++) { const g = 6 + (i % 4); items.push({ name: `m3-${i}.xlsx`, meta: metaFor(`${g}A${Math.floor(i / 4) + 1}`, '2026-W50', i) }); }
    items.push({ name: 'diem-thi.xlsx', skip: 'không phải Báo cáo tuần của EduAttend' });
    const m = groupMetas(items);
    expect(m.ok).toBe(30);
    expect(m.skipped).toEqual([{ name: 'diem-thi.xlsx', why: expect.any(String) }]);
    const bytes = buildSchoolWorkbook(m);
    const sheets = zipSyncList(bytes);
    expect(sheets).toContain('xl/worksheets/sheet1.xml');
    const x = new TextDecoder().decode(unz(bytes)['xl/worksheets/sheet1.xml']);
    for (const g of [6, 7, 8, 9]) expect(x).toContain(`Cộng khối ${g}`);
    expect(x).toContain('Cộng toàn trường');
    expect(x).toContain('HIỆU TRƯỞNG');
    // absent per class = P+K over 3 days = (0+1)+(1+1)+(0+1)=... school total equals the sum of all classes
    const total = 30 * (1 + 2 + 1);
    expect(x).toMatch(new RegExp(`<f>[A-Z]+\\d+(\\+[A-Z]+\\d+){3}</f><v>${total}</v>`));
  });
  it('the same class twice in a week is listed as skipped', () => {
    const m = groupMetas([{ name: 'a.xlsx', meta: metaFor('10A1') }, { name: 'b.xlsx', meta: metaFor('10A1') }]);
    expect(m.ok).toBe(1);
    expect(m.skipped[0]!.name).toBe('b.xlsx');
  });
});

import { unzipSync } from 'fflate';
const unz = (b: Uint8Array) => unzipSync(b);
const zipSyncList = (b: Uint8Array) => Object.keys(unz(b));

describe('backup / restore', () => {
  beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); resetClock(); });

  it('backup → wipe → restore gives identical data, without tokens', async () => {
    const cls = await createClass('10A1', {}, names(45));
    await db.classes.update(cls.id, { token: 'secret-token', cursor: 7 });
    const kids = await db.students.where('classId').equals(cls.id).toArray();
    await markStudent({ classId: cls.id, studentId: kids[0]!.id, sessionId: `${cls.id}:2026-12-03:S`, date: '2026-12-03', status: 'abs_ex', slot: 'S', mode: 'tap', reasons: ['suc_khoe'], note: 'sốt cao' });
    const before = { students: await db.students.toArray(), marks: await db.marks.toArray(), sessions: await db.sessions.toArray() };
    const file = JSON.stringify(await buildBackup());
    expect(file).not.toContain('secret-token');
    await Promise.all(db.tables.map((t) => t.clear()));
    const b = parseBackup(file)!;
    expect(b).not.toBeNull();
    await mergeBackup(b.classes);
    expect(await db.students.toArray()).toEqual(before.students);
    expect(await db.marks.toArray()).toEqual(before.marks);
    expect(await db.sessions.toArray()).toEqual(before.sessions);
    expect((await db.classes.get(cls.id))!.token).toBeUndefined();
    expect(await db.outbox.count()).toBe(0); // local notebook: nothing to sync
  });

  it('restoring an older backup never overwrites newer marks', async () => {
    const cls = await createClass('10A1', {}, names(5));
    const [s0] = await db.students.where('classId').equals(cls.id).toArray();
    const base = { sessionId: `${cls.id}:2026-12-03:S`, studentId: s0!.id, classId: cls.id, date: '2026-12-03' };
    await setMark({ ...base, status: 'abs_unex' });
    const old = parseBackup(JSON.stringify(await buildBackup()))!;
    await setMark({ ...base, status: 'present' });
    const r = await mergeBackup(old.classes);
    expect((await db.marks.get([base.sessionId, base.studentId]))!.status).toBe('present');
    expect(r.kept).toBeGreaterThan(0);
  });

  it('rows restored into a shared class are queued for sync', async () => {
    const cls = await createClass('10A1', {}, names(3));
    const b = parseBackup(JSON.stringify(await buildBackup()))!;
    await db.students.clear(); await db.outbox.clear();
    await db.classes.update(cls.id, { token: 't' });
    await mergeBackup(b.classes);
    expect((await db.outbox.toArray()).filter((o) => o.kind === 'student')).toHaveLength(3);
  });

  it('rejects files that are not backups', () => {
    expect(parseBackup('{"a":1}')).toBeNull();
    expect(parseBackup('nope')).toBeNull();
    expect(parseBackup(JSON.stringify({ app: 'EduAttend', v: 99, classes: [] }))).toBeNull();
  });
});

describe('new year', () => {
  beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); resetClock(); });
  it('closed class stays readable but refuses new marks', async () => {
    const cls = await createClass('10A1', {}, names(5));
    const [s0] = await db.students.where('classId').equals(cls.id).toArray();
    const i = { classId: cls.id, studentId: s0!.id, sessionId: `${cls.id}:2026-12-03:S`, date: '2026-12-03', status: 'abs_ex' as const, slot: 'S' as const, mode: 'tap' as const };
    expect(await markStudent(i)).not.toBeNull();
    await closeYear([cls.id]);
    expect(await markStudent({ ...i, date: '2026-12-04', sessionId: `${cls.id}:2026-12-04:S` })).toBeNull();
    expect(await db.marks.count()).toBe(1);
    expect(await db.students.where('classId').equals(cls.id).count()).toBe(5);
  });
});
