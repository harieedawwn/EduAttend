import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/schema';
import { closeSession, createClass, markStudent, resetClock, updateClassSettings } from '../../db/actions';
import { todayLine } from './todayLine';
import type { Session, Slot } from '../../types/attendance';

const D = '2026-12-03';
beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); resetClock(); });

async function setup(n = 10) {
  const cls = await createClass('10A1', {}, Array.from({ length: n }, (_, i) => ({ name: `Học sinh ${i}`, group: 1 })));
  const st = await db.students.where('classId').equals(cls.id).sortBy('order');
  const mark = (slot: Slot, i: number, status: 'abs_ex' | 'present') => markStudent({ sessionId: `${cls.id}:${D}:${slot}`, classId: cls.id, date: D, slot, studentId: st[i]!.id, status });
  return { cls, mark };
}

describe('Home card (bugs-1.0 #16)', () => {
  it('counts the afternoon when only the afternoon was taken', async () => {
    const { cls, mark } = await setup();
    await mark('C', 0, 'abs_ex'); await mark('C', 1, 'abs_ex');
    expect(await todayLine(cls.id, 10, D)).toBe('8/10 có mặt');
  });
  it('S and C both closed: the main slot wins', async () => {
    const { cls, mark } = await setup();
    await mark('S', 0, 'abs_ex'); await mark('C', 1, 'abs_ex'); await mark('C', 2, 'abs_ex');
    await closeSession(cls.id, D, 'S'); await closeSession(cls.id, D, 'C');
    expect(await todayLine(cls.id, 10, D)).toMatch(/^9\/10 có mặt, đã chốt/);
    await updateClassSettings(cls.id, { mainSlot: 'C' });
    expect(await todayLine(cls.id, 10, D)).toMatch(/^8\/10 có mặt, đã chốt/);
  });
  it('old scan-mode session: unscanned students are not counted present', async () => {
    const { cls, mark } = await setup(10);
    await mark('S', 0, 'present'); await mark('S', 1, 'present'); await mark('S', 2, 'abs_ex');
    await db.sessions.where('classId').equals(cls.id).modify((x: Session) => { (x as { mode: string }).mode = 'scan'; }); // stored by ≤2.0
    expect(await todayLine(cls.id, 10, D)).toBe('2/10 có mặt');
  });
  it('nothing taken today', async () => {
    const { cls } = await setup();
    expect(await todayLine(cls.id, 10, D)).toBe('Chưa điểm danh');
  });
  it('a holiday day never reads "Chưa điểm danh" (P21)', async () => {
    const { setHoliday } = await import('../../db/actions');
    const { cls } = await setup();
    await setHoliday(cls.id, D);
    expect(await todayLine(cls.id, 10, D)).toBe('Ngày nghỉ toàn lớp');
  });
});
