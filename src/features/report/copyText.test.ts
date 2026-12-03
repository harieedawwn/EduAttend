import { reportText } from './copyText';
import type { Mark, MarkStatus, Reason, Student } from '../../types/attendance';

const names = ['Hồ Bảo Ngọc', 'Trần Anh Đức', 'Lê Văn Bình', 'Bùi Quang Minh'];
const students: Student[] = Array.from({ length: 45 }, (_, i) => ({
  id: `S${i}`, classId: 'C', name: names[i] ?? `Nguyễn Phạm Hoàng Bảo Ngọc ${i}`, group: 1, order: i, seat: null, archived: false, hlc: '',
}));
const m = (i: number, status: MarkStatus, extra: { time?: string; reason?: Reason } = {}): Mark =>
  ({ sessionId: 'x', studentId: `S${i}`, classId: 'C', date: '2026-12-03', status, by: 'local', source: 'tap', hlc: '', ...extra });

describe('reportText', () => {
  it('matches the spec example', () => {
    const t = reportText('10A1', '2026-12-03', 'S', students, [m(0, 'abs_ex', { reason: 'om' }), m(1, 'abs_unex'), m(2, 'abs_unex'), m(3, 'late_unex', { time: '07:18' }), m(5, 'present')]);
    expect(t).toBe([
      '10A1, sáng 03/12/2026',
      'Có mặt: 42/45',
      'Nghỉ có phép (1): Hồ Bảo Ngọc (Ốm)',
      'Nghỉ không phép (2): Trần Anh Đức, Lê Văn Bình',
      'Đi trễ (1): Bùi Quang Minh 07:18 (không phép)',
    ].join('\n'));
  });
  it('fully present class', () => {
    expect(reportText('10A1', '2026-12-03', 'T3', students, [])).toBe('10A1, tiết 3 03/12/2026\nCó mặt: 45/45. Đủ lớp.');
  });
  it('"Đủ lớp." only when nobody is absent or late (bugs-1.0 #14)', () => {
    expect(reportText('10A1', '2026-12-03', 'S', students, [m(3, 'late_ex', { time: '07:30' })])).not.toContain('Đủ lớp');
    expect(reportText('10A1', '2026-12-03', 'S', students, [m(3, 'abs_ex')])).not.toContain('Đủ lớp');
    expect(reportText('10A1', '2026-12-03', 'S', students, [m(3, 'present')])).toContain('Đủ lớp.');
  });
});
