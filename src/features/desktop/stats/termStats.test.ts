import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../db/actions';
import type { Mark, Session, Student } from '../../../types/attendance';
import { attentionList, termRange, termStats } from './termStats';

const C = 'C1';
const settings = { ...DEFAULT_SETTINGS, level: 'thcs_thpt' as const, schoolYearStart: '09-05', sem2Start: '01-18', yearEnd: '05-31' };
const cls = { settings, createdAt: new Date(2026, 8, 1).getTime() };
const st = (id: string, name: string): Student => ({ id, classId: C, name, group: 1, order: 1, seat: null, archived: false, hlc: '' });
const ses = (date: string): Session => ({ id: `${C}:${date}:S`, classId: C, date, slot: 'S', mode: 'tap', status: 'closed', closedAt: 1, hlc: '' });
const mk = (date: string, studentId: string, status: Mark['status']): Mark => ({ sessionId: `${C}:${date}:S`, studentId, classId: C, date, status, by: 'local', source: 'tap', hlc: '' });

describe('termStats', () => {
  it('HK1 / HK2 split at sem2Start inside the school year', () => {
    expect(termRange('hk1', '2027-03-02', settings)).toEqual(['2026-09-05', '2027-01-17']);
    expect(termRange('hk2', '2026-10-02', settings)).toEqual(['2027-01-18', '2027-05-31']);
    expect(termRange('year', '2026-10-02', settings)).toEqual(['2026-09-05', '2027-05-31']);
  });
  it('counts P, K, total, trễ per term; flags 2 K in a row and ≥ 35 buổi', () => {
    const a = st('A', 'Nguyễn Phạm Hoàng Bảo Ngọc'), b = st('B', 'Lê Văn Bình');
    const dates = Array.from({ length: 40 }, (_, k) => `2026-10-${String(k % 28 + 1).padStart(2, '0')}`).slice(0, 28)
      .concat(Array.from({ length: 12 }, (_, k) => `2027-02-${String(k + 1).padStart(2, '0')}`));
    const sessions = dates.map(ses);
    const marks = [
      ...dates.slice(0, 36).map((d) => mk(d, 'A', 'abs_ex')),
      mk('2026-10-03', 'B', 'abs_unex'), mk('2026-10-04', 'B', 'abs_unex'), mk('2026-10-06', 'B', 'late_ex'), mk('2027-02-01', 'B', 'abs_ex'),
    ];
    const i = { cls, students: [a, b], sessions, marks, today: '2027-03-01' };
    const hk1 = termStats(i, 'hk1');
    expect(hk1.held).toBe(28);
    expect(hk1.rows.find((r) => r.student.id === 'B')).toMatchObject({ ex: 0, unex: 2, total: 2, late: 1, run: 2, runEnd: '2026-10-04' });
    expect(termStats(i, 'hk2').rows.find((r) => r.student.id === 'B')).toMatchObject({ ex: 1, unex: 0, run: 0 });
    expect(termStats(i, 'year').rows.find((r) => r.student.id === 'A')!.total).toBe(36);
    const att = attentionList(i, 'hk1');
    expect(att.map((x) => [x.student.id, x.run, x.year, x.severe])).toEqual([['A', 0, 36, false], ['B', 2, 0, false]]);
  });
});
