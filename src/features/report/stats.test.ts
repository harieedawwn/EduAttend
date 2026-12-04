import { describe, expect, it } from 'vitest';
import { monthsWithSessions, monthStats, rate } from './stats';
import type { Mark, Session, Student } from '../../types/attendance';

const closed = (date: string): Session => ({ id: `C:${date}:S`, classId: 'C', date, slot: 'S', mode: 'tap', status: 'closed', hlc: '' });

describe('monthsWithSessions (bugs-1.0 #17)', () => {
  it('lists the school-year months up to today, newest first, even with no sessions', () => {
    expect(monthsWithSessions([], '2026-12-03')).toEqual(['2026-12', '2026-11', '2026-10', '2026-09']);
  });
  it('before the start date it belongs to the previous school year', () => {
    expect(monthsWithSessions([], '2026-03-10').slice(-1)).toEqual(['2025-09']);
    expect(monthsWithSessions([], '2026-03-10')).toHaveLength(7);
  });
  it('keeps a month outside the range when it has a closed session', () => {
    expect(monthsWithSessions([closed('2026-06-02')], '2026-12-03')).toContain('2026-06');
  });
  it('never more than 12 school-year months', () => {
    expect(monthsWithSessions([], '2026-08-31')).toHaveLength(12);
  });
});

describe('2.0 month rules (P17)', () => {
  const cls = { settings: { mainSlot: 'S', schoolYearStart: '09-05' } as never, createdAt: new Date(2026, 8, 5).getTime() };
  const mk = (id: string, extra: object = {}): Student => ({ id, classId: 'C', name: id, group: 1, order: 0, seat: null, archived: false, hlc: '', ...extra });
  const day = (date: string, status: Session['status'] = 'closed'): Session => ({ id: `C:${date}:S`, classId: 'C', date, slot: 'S', mode: 'tap', status, hlc: '' });
  const abs = (id: string, date: string): Mark => ({ sessionId: `C:${date}:S`, studentId: id, classId: 'C', date, status: 'abs_unex', by: 'x', source: 'tap', hlc: '' });
  const who = (y: number, m: number, students: Student[]) => monthStats({ cls, students, sessions: [day('2026-11-03'), day('2026-12-02'), day('2026-12-09')], marks: [abs('left', '2026-11-03'), abs('left', '2026-12-02')], year: y, month: m }).rows.map((r) => r.student.id);
  const students = [mk('stay'), mk('left', { archived: true, archivedAt: '2026-12-10' }), mk('new', { enrolledAt: '2026-12-05' })];

  it('student archived on 2026-12-10 is in the November register and in December', () => {
    expect(who(2026, 11, students)).toEqual(['stay', 'left']);
    expect(who(2026, 12, students)).toEqual(['stay', 'left', 'new']);
    expect(who(2027, 1, students)).toEqual(['stay', 'new']);
  });
  it('their November absence is still counted', () => {
    const s = monthStats({ cls, students, sessions: [day('2026-11-03')], marks: [abs('left', '2026-11-03')], year: 2026, month: 11 });
    expect(s.rows.find((r) => r.student.id === 'left')!.unexcused).toBe(1);
  });
  it('holiday sessions are no buổi, even when another session of the same day was closed; rates ignore them', () => {
    const sessions = [day('2026-12-01'), day('2026-12-02'), day('2026-12-03', 'holiday'), { ...day('2026-12-03'), id: 'C:2026-12-03:C', slot: 'C' as const }];
    const s = monthStats({ cls, students: [mk('stay')], sessions, marks: [abs('stay', '2026-12-01')], year: 2026, month: 12 });
    expect(s.sessions.map((x) => x.date)).toEqual(['2026-12-01', '2026-12-02']);
    expect(rate(s.sessions.length, s.rows[0]!.unexcused)).toBe(50);
  });
  it('a holiday month alone does not appear as a month with sessions', () => {
    expect(monthsWithSessions([day('2026-02-10', 'holiday')], '2026-12-03')).not.toContain('2026-02');
  });
});
