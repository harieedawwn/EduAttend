import { reportText, weekReportText } from './copyText';
import type { Mark, MarkStatus, ReasonCode, Reason, Session, Student } from '../../types/attendance';

const names = ['Hồ Bảo Ngọc', 'Trần Anh Đức', 'Lê Văn Bình', 'Bùi Quang Minh'];
const students: Student[] = Array.from({ length: 45 }, (_, i) => ({
  id: `S${i}`, classId: 'C', name: names[i] ?? `Nguyễn Phạm Hoàng Bảo Ngọc ${i}`, group: 1, order: i, seat: null, archived: false, hlc: '',
}));
const m = (i: number, status: MarkStatus, extra: { time?: string; reason?: Reason; reasons?: ReasonCode[]; note?: string; date?: string } = {}): Mark =>
  ({ sessionId: `C:${extra.date ?? '2026-12-03'}:S`, studentId: `S${i}`, classId: 'C', date: extra.date ?? '2026-12-03', status, by: 'local', source: 'tap', hlc: '', ...extra });

describe('reportText', () => {
  it('matches the spec example', () => {
    const t = reportText('10A1', '2026-12-03', 'S', students, [m(0, 'abs_ex', { reason: 'om' }), m(1, 'abs_unex'), m(2, 'abs_unex'), m(3, 'late_unex', { time: '07:18' }), m(5, 'present')]);
    expect(t).toBe([
      '10A1, sáng 03/12/2026',
      'Có mặt: 42/45',
      'Nghỉ có phép (1): Hồ Bảo Ngọc (Sức khỏe)',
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

describe('reasons and notes (spec v2 §4.3)', () => {
  const note60 = 'Bị sốt cao từ tối qua, mẹ đã gọi điện báo cho cô giáo chủ nhiệm';
  it('joins several reasons with ", " and appends a 60-char note', () => {
    expect(note60.length).toBeGreaterThanOrEqual(60);
    const n = note60.slice(0, 60);
    const t = reportText('10A1', '2026-12-03', 'S', students, [m(0, 'abs_ex', { reasons: ['suc_khoe', 'gia_dinh'], note: n })]);
    expect(t).toContain(`Nghỉ có phép (1): Hồ Bảo Ngọc (Sức khỏe, Việc gia đình: ${n})`);
  });
  it('late line carries kind, reasons and note', () => {
    const t = reportText('10A1', '2026-12-03', 'S', students, [m(3, 'late_unex', { time: '07:18', reasons: ['ket_xe', 'mua_bao'], note: 'đường ngập' })]);
    expect(t).toContain('Đi trễ (1): Bùi Quang Minh 07:18 (không phép, Kẹt xe, Mưa bão: đường ngập)');
  });
  it('a note without a reason stands alone; a 1.1 reason still reads', () => {
    expect(reportText('10A1', '2026-12-03', 'S', students, [m(1, 'abs_unex', { note: 'không liên lạc được' })])).toContain('Trần Anh Đức (không liên lạc được)');
    expect(reportText('10A1', '2026-12-03', 'S', students, [m(1, 'abs_ex', { reason: 'gia_dinh' })])).toContain('Trần Anh Đức (Việc gia đình)');
  });
});

describe('weekReportText', () => {
  const week = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
  const sess = (date: string, status: Session['status'] = 'closed', slot: Session['slot'] = 'S'): Session =>
    ({ id: `C:${date}:${slot}`, classId: 'C', date, slot, mode: 'tap', status, hlc: '' });
  const n60 = 'Bị sốt cao từ tối qua, mẹ đã gọi điện báo cho cô giáo chủ n'.slice(0, 60);
  it('sĩ số per day, holiday, absences with P/K, reasons and totals', () => {
    const sessions = [sess('2026-11-30'), sess('2026-12-01', 'holiday'), sess('2026-12-02'), sess('2026-12-03', 'open')];
    const marks = [
      m(0, 'abs_ex', { date: '2026-11-30', reasons: ['suc_khoe', 'gia_dinh'], note: n60 }),
      m(0, 'abs_unex', { date: '2026-12-02' }),
      m(3, 'late_ex', { date: '2026-12-02', time: '07:20' }),
      m(1, 'abs_unex', { date: '2026-12-03' }), // open buổi: not counted
    ];
    expect(weekReportText('10A1', week, students, sessions, marks, 'S')).toBe([
      'Báo cáo tuần 30/11–05/12/2026, 10A1',
      'T2 30/11: 44/45',
      'T3 01/12: nghỉ cả lớp',
      'T4 02/12: 44/45',
      'Nghỉ trong tuần:',
      `- Hồ Bảo Ngọc: T2 P (Sức khỏe, Việc gia đình: ${n60}), T4 K`,
      '- Bùi Quang Minh: T4 trễ 07:20',
      'Tổng: Nghỉ P 1 · Nghỉ K 1 · Trễ 1',
    ].join('\n'));
  });
  it('week with no absences and week with no buổi', () => {
    expect(weekReportText('10A1', week, students, [sess('2026-11-30')], [], 'S')).toBe('Báo cáo tuần 30/11–05/12/2026, 10A1\nT2 30/11: 45/45\nCả tuần không ai nghỉ.');
    expect(weekReportText('10A1', week, students, [], [], 'S')).toContain('chưa có buổi nào');
  });
});
