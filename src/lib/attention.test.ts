import { attention, isoWeek, yearStartOf, type AttentionInput } from './attention';
import type { Mark, MarkStatus, Session } from '../types/attendance';

const sess = (date: string, status: Session['status'] = 'closed', slot: Session['slot'] = 'S'): Session =>
  ({ id: `C:${date}:${slot}`, classId: 'C', date, slot, mode: 'tap', status, hlc: '' });
const mark = (date: string, studentId: string, status: MarkStatus, slot = 'S'): Mark =>
  ({ sessionId: `C:${date}:${slot}`, studentId, classId: 'C', date, status, by: 'local', source: 'tap', hlc: '' });
const base = (p: Partial<AttentionInput>): AttentionInput =>
  ({ sessions: [], marks: [], level: 'thcs_thpt', today: '2026-12-03', schoolYearStart: '09-01', mainSlot: 'S', ...p });

describe('dates', () => {
  it('iso week runs Monday..Sunday', () => {
    expect(isoWeek('2026-12-03')).toEqual(['2026-11-30', '2026-12-06']); // Thursday
    expect(isoWeek('2026-12-06')).toEqual(['2026-11-30', '2026-12-06']); // Sunday
    expect(isoWeek('2026-11-30')).toEqual(['2026-11-30', '2026-12-06']);
  });
  it('school year start', () => {
    expect(yearStartOf('2026-12-03', '09-01')).toBe('2026-09-01');
    expect(yearStartOf('2027-03-10', '09-01')).toBe('2026-09-01');
  });
});

describe('unexcused twice in a row', () => {
  it('flags only when the last two closed main sessions are both abs_unex', () => {
    const r = attention(base({
      sessions: [sess('2026-12-01'), sess('2026-12-02'), sess('2026-12-03')],
      marks: [mark('2026-12-02', 'A', 'abs_unex'), mark('2026-12-03', 'A', 'abs_unex'), mark('2026-12-01', 'B', 'abs_unex'), mark('2026-12-03', 'B', 'abs_unex'), mark('2026-12-02', 'C', 'abs_ex'), mark('2026-12-03', 'C', 'abs_unex')],
    }));
    expect(r.get('A')?.[0]?.text).toBe('Vắng không phép 2 buổi liền');
    expect(r.has('B')).toBe(false);
    expect(r.has('C')).toBe(false);
  });
  it('ignores open sessions and tiết sessions', () => {
    const r = attention(base({
      sessions: [sess('2026-12-02'), sess('2026-12-03', 'open'), sess('2026-12-03', 'closed', 'T1')],
      marks: [mark('2026-12-02', 'A', 'abs_unex'), mark('2026-12-03', 'A', 'abs_unex'), mark('2026-12-03', 'A', 'abs_unex', 'T1')],
    }));
    expect(r.has('A')).toBe(false);
  });
});

describe('late three times this ISO week', () => {
  it('counts only this week', () => {
    const days = ['2026-11-27', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'];
    const r = attention(base({
      sessions: days.map((d) => sess(d)),
      marks: [...days.map((d) => mark(d, 'A', 'late_unex')), mark('2026-11-27', 'B', 'late_ex'), mark('2026-11-30', 'B', 'late_ex'), mark('2026-12-01', 'B', 'late_unex')],
    }));
    expect(r.get('A')?.[0]?.text).toBe('Đi trễ 4 lần tuần này');
    expect(r.has('B')).toBe(false);
  });
});

describe('year count', () => {
  const days = (n: number) => Array.from({ length: n }, (_, k) => { const d = new Date(2026, 8, 1 + k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const make = (n: number, level: AttentionInput['level']) => {
    const ds = days(n);
    return attention(base({ level, sessions: ds.map((d) => sess(d)), marks: ds.map((d, k) => mark(d, 'A', k % 2 ? 'abs_ex' : 'abs_unex')) }));
  };
  it('THCS/THPT: 34 → nothing, 35 → warning, 45 → severe', () => {
    expect(make(34, 'thcs_thpt').get('A')?.some((f) => f.text.startsWith('Đã nghỉ'))).toBeFalsy();
    const w = make(35, 'thcs_thpt').get('A')!.find((f) => f.text.startsWith('Đã nghỉ'))!;
    expect(w).toEqual({ text: 'Đã nghỉ 35/45 buổi', severe: false });
    expect(make(45, 'thcs_thpt').get('A')!.find((f) => f.text.startsWith('Đã nghỉ'))!.severe).toBe(true);
  });
  it('tiểu học and khác: never', () => {
    expect(make(40, 'tieu_hoc').get('A')?.some((f) => f.text.startsWith('Đã nghỉ'))).toBeFalsy();
    expect(make(40, 'khac').get('A')?.some((f) => f.text.startsWith('Đã nghỉ'))).toBeFalsy();
  });
  it('absences before the school year do not count', () => {
    const ds = Array.from({ length: 40 }, (_, k) => `2026-0${k < 20 ? 7 : 8}-${String((k % 20) + 1).padStart(2, '0')}`);
    const r = attention(base({ sessions: ds.map((d) => sess(d)), marks: ds.map((d) => mark(d, 'A', 'abs_ex')) }));
    expect(r.has('A')).toBe(false);
  });
  it('a closed afternoon counts when the morning is not closed', () => {
    const r = attention(base({
      sessions: [sess('2026-12-02'), sess('2026-12-03', 'open'), sess('2026-12-03', 'closed', 'C')],
      marks: [mark('2026-12-02', 'A', 'abs_unex'), mark('2026-12-03', 'A', 'abs_unex', 'C')],
    }));
    expect(r.get('A')?.[0]?.text).toBe('Vắng không phép 2 buổi liền');
  });
});
