import { describe, expect, it } from 'vitest';
import { archivedOf, inPeriod } from './enrolment';
import { legacyReason, reasonFields, reasonsOf } from './reasons';
import { normalizeSettings } from './settings';
import type { ClassSettings, Student } from '../types/attendance';

const created = new Date(2026, 8, 5, 9).getTime();
const stu = (p: Partial<Student> = {}): Student => ({ id: 's', classId: 'c', name: 'Trần Thị Thanh Thảo', group: 1, order: 0, seat: null, archived: false, hlc: '', ...p });

describe('inPeriod (spec v2 §2)', () => {
  const left = stu({ archived: true, archivedAt: '2026-12-10' });
  it('student archived on 2026-12-10 is in the whole of November and in December', () => {
    expect(inPeriod(left, created, '2026-11-01', '2026-11-30')).toBe(true);
    expect(inPeriod(left, created, '2026-12-01', '2026-12-31')).toBe(true);
  });
  it('and is gone from January', () => {
    expect(inPeriod(left, created, '2027-01-01', '2027-01-31')).toBe(false);
  });
  it('archivedAt on the first day of a month means they left before it counted', () => {
    expect(inPeriod(stu({ archived: true, archivedAt: '2026-12-01' }), created, '2026-12-01', '2026-12-31')).toBe(false);
    expect(inPeriod(stu({ archived: true, archivedAt: '2026-12-02' }), created, '2026-12-01', '2026-12-31')).toBe(true);
  });
  it('enrolledAt after the month end excludes; missing enrolledAt = class creation date', () => {
    expect(inPeriod(stu({ enrolledAt: '2026-12-15' }), created, '2026-11-01', '2026-11-30')).toBe(false);
    expect(inPeriod(stu({ enrolledAt: '2026-12-15' }), created, '2026-12-01', '2026-12-31')).toBe(true);
    expect(inPeriod(stu(), created, '2026-08-01', '2026-08-31')).toBe(false);
    expect(inPeriod(stu(), created, '2026-09-01', '2026-09-30')).toBe(true);
  });
  it('a 1.1 archived row without a date falls back to the day of its last write', () => {
    const hlc = `${new Date(2026, 10, 20, 12).getTime().toString(36).padStart(9, '0')}.000.d`;
    const s = stu({ archived: true, hlc });
    expect(archivedOf(s)).toBe('2026-11-20');
    expect(inPeriod(s, created, '2026-11-01', '2026-11-30')).toBe(true);
    expect(inPeriod(s, created, '2026-12-01', '2026-12-31')).toBe(false);
  });
});

describe('reasons', () => {
  it('legacy mirror and reading', () => {
    expect(legacyReason('suc_khoe')).toBe('om');
    expect(legacyReason('gia_dinh')).toBe('gia_dinh');
    expect(legacyReason('ket_xe')).toBe('khac');
    expect(reasonsOf({ reason: 'om' })).toEqual(['suc_khoe']);
    expect(reasonsOf({ reason: 'om', reasons: ['co_don'] })).toEqual(['co_don']);
    expect(reasonsOf({})).toEqual([]);
    expect(reasonFields(['khac', 'khac', 'co_don'])).toEqual({ reasons: ['khac', 'co_don'], reason: 'khac' });
    expect(reasonFields([])).toEqual({});
  });
});

describe('normalizeSettings', () => {
  it("reads 'map' as 'list' and fills the 2.0 dates, keeping what a class already has", () => {
    const old = { mode: 'tap', view: 'map', groups: 4, level: 'thcs_thpt', mainSlot: 'S', seatsPerDesk: 2, desksPerColumn: 5, schoolYearStart: '09-01' } as ClassSettings;
    expect(normalizeSettings(old)).toMatchObject({ view: 'list', sem2Start: '01-18', yearEnd: '05-31', schoolYearStart: '09-01' });
    expect(normalizeSettings({ ...old, view: 'group', sem2Start: '02-01' })).toMatchObject({ view: 'group', sem2Start: '02-01' });
  });
});
