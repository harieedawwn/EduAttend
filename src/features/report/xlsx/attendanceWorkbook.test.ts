import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { buildAttendanceWorkbook, xlsxFileName, type WorkbookInput } from './attendanceWorkbook';
import { colLetter, esc, safeSheetName } from './writer';
import type { LocalClass, Mark, MarkStatus, Session, Student } from '../../../types/attendance';

const NAMES = ['Nguyễn Phạm Hoàng Bảo Ngọc', '=SUM(A1) Trần Đức', '+Lê "Văn" <Bình> & Co', 'Đặng Thị Ánh Tuyết'];
export function sample(year = 2026, month = 12, n = 45): WorkbookInput {
  const cls = { id: 'c1', name: '10A1', settings: { mode: 'tap', view: 'map', groups: 4, level: 'thcs_thpt', mainSlot: 'S', seatsPerDesk: 2, desksPerColumn: 6, schoolYearStart: '09-01' }, createdAt: 0, hlc: '', myRole: 'owner', cursor: 0 } as LocalClass;
  const students: Student[] = Array.from({ length: n }, (_, k) => ({ id: `s${k}`, classId: 'c1', name: k < NAMES.length ? NAMES[k]! : `Học sinh ${k + 1}`, group: (k % 4) + 1, order: k, seat: null, archived: false, hlc: '' }));
  const sessions: Session[] = [], marks: Mark[] = [];
  const days = new Date(year, month, 0).getDate();
  for (let d = 1; d <= days; d++) {
    const dt = new Date(year, month - 1, d);
    if (dt.getDay() === 0) continue;
    const date = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const id = `c1:${date}:S`;
    sessions.push({ id, classId: 'c1', date, slot: 'S', mode: 'tap', status: 'closed', closedAt: 1, closedBy: 'm1', hlc: '' });
    const st: MarkStatus[] = ['abs_ex', 'abs_unex', 'late_ex', 'late_unex'];
    for (let k = 0; k < n; k++) if ((k + d) % 7 === 0) marks.push({ sessionId: id, studentId: `s${k}`, classId: 'c1', date, status: st[(k + d) % 4]!, time: '07:18', reason: 'om', by: 'm1', source: 'tap', hlc: '' });
  }
  return { cls, students, sessions, marks, members: [{ id: 'm1', classId: 'c1', name: 'Cô Lan', role: 'owner', createdAt: 0 }], year, month };
}

const parts = (b: Uint8Array) => Object.fromEntries(Object.entries(unzipSync(b)).map(([k, v]) => [k, strFromU8(v)]));

describe('writer helpers', () => {
  it('column letters', () => { expect([1, 26, 27, 34, 52, 53].map(colLetter)).toEqual(['A', 'Z', 'AA', 'AH', 'AZ', 'BA']); });
  it('escapes xml and strips control chars', () => { expect(esc('a&b<c>"d\'\u0001')).toBe('a&amp;b&lt;c&gt;&quot;d&apos;'); });
  it('sheet names are safe', () => { expect(safeSheetName('a[b]:c*?/\\' + 'x'.repeat(40)).length).toBeLessThanOrEqual(31); expect(safeSheetName('Tháng 12-2026')).toBe('Tháng 12-2026'); });
  it('file name is ascii', () => { expect(xlsxFileName('10A1', 12, 2026)).toBe('Diem danh 10A1 thang 12-2026.xlsx'); expect(xlsxFileName('Đỗ Ân 6/1', 1, 2026)).toBe('Diem danh Do An 61 thang 1-2026.xlsx'); });
});

describe('attendance workbook', () => {
  const p = parts(buildAttendanceWorkbook(sample()));
  const s1 = p['xl/worksheets/sheet1.xml']!;
  it('has all required parts', () => {
    for (const k of ['[Content_Types].xml', '_rels/.rels', 'docProps/app.xml', 'docProps/core.xml', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']) expect(p[k], k).toBeTruthy();
  });
  it('sheet names and print titles', () => {
    expect(p['xl/workbook.xml']).toContain('name="Tháng 12-2026"');
    expect(p['xl/workbook.xml']).toContain('name="Chi tiết vắng trễ"');
    expect(p['xl/workbook.xml']).toContain(`<definedName name="_xlnm.Print_Titles" localSheetId="0">'Tháng 12-2026'!$7:$8</definedName>`);
  });
  it('freeze panes, print setup, schema order', () => {
    expect(s1).toContain('<pane xSplit="3" ySplit="8" topLeftCell="D9"');
    expect(s1).toContain('orientation="landscape" fitToWidth="1" fitToHeight="1"');
    expect(s1).toContain('<pageSetUpPr fitToPage="1"/>');
    const order = ['<sheetPr>', '<dimension', '<sheetViews>', '<sheetFormatPr', '<cols>', '<sheetData>', '<mergeCells', '<conditionalFormatting', '<printOptions', '<pageMargins', '<pageSetup'].map((t) => s1.indexOf(t));
    expect(order.every((v) => v >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('totals are live formulas with a helper cell', () => {
    expect(s1).toContain('<f>COUNTIF(D9:AH9,&quot;P&quot;)</f>');
    expect(s1).toContain('<f>COUNTIF(D9:AH9,&quot;K&quot;)</f>');
    expect(s1).toContain('<f>COUNTIF(D9:AH9,&quot;T&quot;)</f>');
    expect(s1).toContain('IF($AO$3=0,&quot;&quot;,ROUND(($AO$3-AK9)/$AO$3*100,1))');
    expect(s1).toContain('<col min="41" max="41" width="4" customWidth="1" hidden="1"/>');
  });
  it('year conditional format only for thcs/thpt', () => {
    expect(s1).toContain('operator="greaterThanOrEqual"><formula>45</formula>');
    const inp = sample(); inp.cls.settings.level = 'tieu_hoc';
    expect(parts(buildAttendanceWorkbook(inp))['xl/worksheets/sheet1.xml']).not.toContain('conditionalFormatting');
  });
  it('names that look like formulas stay inline strings', () => {
    expect(s1).toContain('<is><t xml:space="preserve">=SUM(A1) Trần Đức</t></is>');
    expect(s1).toContain('+Lê &quot;Văn&quot; &lt;Bình&gt; &amp; Co');
    expect(s1).not.toContain('<f>SUM');
  });
  it('legend and teacher', () => {
    expect(s1).toContain('Ô trống: có mặt   P: nghỉ có phép   K: nghỉ không phép   T: đi trễ');
    expect(s1).toContain('Lớp 10A1 · Năm học 2026–2027 · GVCN Cô Lan');
    expect(s1).toContain('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM');
    expect(p['xl/worksheets/sheet1.xml']).toContain('Trang &amp;P/&amp;N');
  });
  it('detail sheet has filter and frozen header', () => {
    const s2 = p['xl/worksheets/sheet2.xml']!;
    expect(s2).toContain('<autoFilter ref="A1:H');
    expect(s2).toContain('<pane ySplit="1" topLeftCell="A2"');
    expect(s2).toContain('Nghỉ có phép');
  });
  it('empty class / month still builds', () => {
    const inp = sample(2026, 2, 0); inp.sessions = []; inp.marks = [];
    expect(() => buildAttendanceWorkbook(inp)).not.toThrow();
  });
});

// `XLSX_OUT=/path/file.xlsx npx vitest --run attendanceWorkbook` writes a sample month for tools/check_xlsx.py.
describe.skipIf(!process.env.XLSX_OUT)('sample file', () => {
  it('writes', async () => {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(process.env.XLSX_OUT!, buildAttendanceWorkbook(sample()));
  });
});

describe('main session rule in the register (bugs-1.0 #3)', () => {
  const mk = (sl: { slot: 'S' | 'C' | 'T2'; absent: boolean }[]) => {
    const inp = sample(2026, 12, 3);
    inp.sessions = []; inp.marks = [];
    for (const { slot, absent } of sl) {
      const id = `c1:2026-12-01:${slot}`;
      inp.sessions.push({ id, classId: 'c1', date: '2026-12-01', slot, mode: 'tap', status: 'closed', hlc: '' });
      if (absent) inp.marks.push({ sessionId: id, studentId: 's1', classId: 'c1', date: '2026-12-01', status: 'abs_unex', by: 'm1', source: 'tap', hlc: '' });
    }
    const x = parts(buildAttendanceWorkbook(inp));
    return { s1: x['xl/worksheets/sheet1.xml']!, s2: x['xl/worksheets/sheet2.xml']! };
  };
  const held = (s1: string) => /<c r="[A-Z]+3"[^>]*><v>(\d+)<\/v>/.exec(s1)?.[1];
  it('S and C same day: only the main slot counts', () => {
    const { s1, s2 } = mk([{ slot: 'S', absent: false }, { slot: 'C', absent: true }]);
    expect(held(s1)).toBe('1');
    expect(s1).not.toContain('<t xml:space="preserve">K</t>');
    expect(s2).not.toContain('Chiều');
  });
  it('only the afternoon closed: it counts, sheet 2 says Chiều', () => {
    const { s1, s2 } = mk([{ slot: 'C', absent: true }]);
    expect(held(s1)).toBe('1');
    expect(s1).toContain('>K<');
    expect(s2).toContain('Chiều');
  });
  it('only the morning closed', () => {
    const { s1, s2 } = mk([{ slot: 'S', absent: true }]);
    expect(held(s1)).toBe('1');
    expect(s2).toContain('Sáng');
  });
  it('tiết only: not counted in sheet 1, listed in sheet 2', () => {
    const { s1, s2 } = mk([{ slot: 'T2', absent: true }]);
    expect(held(s1)).toBe('0');
    expect(s1).not.toContain('>K<');
    expect(s2).toContain('Tiết 2');
  });
});
