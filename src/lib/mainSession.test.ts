import { describe, expect, it } from 'vitest';
import { countedSessions } from './mainSession';
import type { Session, Slot } from '../types/attendance';

const s = (date: string, slot: Slot, status: Session['status'] = 'closed'): Session => ({ id: `C:${date}:${slot}`, classId: 'C', date, slot, mode: 'tap', status, hlc: '' });
const slots = (l: Session[]) => l.map((x) => `${x.date}:${x.slot}`);

describe('countedSessions (bugs-1.0 #3)', () => {
  it('S and C on the same day: the main slot wins', () => {
    const l = [s('2026-12-01', 'S'), s('2026-12-01', 'C')];
    expect(slots(countedSessions(l, 'S'))).toEqual(['2026-12-01:S']);
    expect(slots(countedSessions(l, 'C'))).toEqual(['2026-12-01:C']);
  });
  it('only the afternoon closed: it counts although the main slot is S', () => {
    expect(slots(countedSessions([s('2026-12-01', 'C')], 'S'))).toEqual(['2026-12-01:C']);
  });
  it('only the morning closed', () => {
    expect(slots(countedSessions([s('2026-12-01', 'S')], 'C'))).toEqual(['2026-12-01:S']);
  });
  it('tiết sessions and open sessions never count', () => {
    expect(countedSessions([s('2026-12-01', 'T3'), s('2026-12-02', 'S', 'open')], 'S')).toEqual([]);
  });
  it('an open main session does not hide a closed other one', () => {
    expect(slots(countedSessions([s('2026-12-01', 'S', 'open'), s('2026-12-01', 'C')], 'S'))).toEqual(['2026-12-01:C']);
  });
  it('sorted by date', () => {
    expect(slots(countedSessions([s('2026-12-03', 'S'), s('2026-12-01', 'C')], 'S'))).toEqual(['2026-12-01:C', '2026-12-03:S']);
  });
});
