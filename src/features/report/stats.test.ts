import { describe, expect, it } from 'vitest';
import { monthsWithSessions } from './stats';
import type { Session } from '../../types/attendance';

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
