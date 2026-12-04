import { addDays, schoolDays, weekOf } from './schoolDays';

describe('schoolDays', () => {
  it('5 school days over a weekend: Thu 03/12 → Mon 07/12 skips Sunday only (Sat is a school day)', () => {
    expect(schoolDays('2026-12-03', '2026-12-07')).toEqual(['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-07']);
  });
  it('skips holidays and crosses month and year ends', () => {
    expect(schoolDays('2026-12-30', '2027-01-04', new Set(['2027-01-01']))).toEqual(['2026-12-30', '2026-12-31', '2027-01-02', '2027-01-04']);
  });
  it('empty for a reversed range; a wild range is capped', () => {
    expect(schoolDays('2026-12-07', '2026-12-03')).toEqual([]);
    expect(schoolDays('2026-01-01', '2036-01-01').length).toBeLessThan(150);
  });
  it('weekOf is Monday..Saturday, also when asked on a Sunday', () => {
    expect(weekOf('2026-12-03')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(weekOf('2026-12-06')[0]).toBe('2026-11-30');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });
});
