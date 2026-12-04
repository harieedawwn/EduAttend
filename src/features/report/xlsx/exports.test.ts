import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { buildAttendanceWorkbook } from './attendanceWorkbook';
import { buildTermWorkbook, termCopyColumns } from './termWorkbook';
import { buildWeekWorkbook, type EaMeta } from './weekWorkbook';
import { termRange, gradeOf, isoWeekKey } from './period';
import { sample } from './attendanceWorkbook.test';
import type { ExportOptions } from './common';

const opts: ExportOptions = { school: { donViChuQuan: 'Sở GD&ĐT Đà Nẵng', tenTruong: 'THPT Nguyễn Thị Minh Khai', diaDanh: 'Đà Nẵng' }, font: 'Times New Roman', date: '2026-12-04', bgh: true };
const parts = (b: Uint8Array) => Object.fromEntries(Object.entries(unzipSync(b)).map(([k, v]) => [k, strFromU8(v)]));

describe('terms', () => {
  it('HK1 / HK2 / year ranges from the class settings', () => {
    const s = { schoolYearStart: '09-05', sem2Start: '01-18', yearEnd: '05-31' };
    expect(termRange(s, 'hk1', '2026-12-04')).toMatchObject({ from: '2026-09-05', to: '2027-01-17', y0: 2026 });
    expect(termRange(s, 'hk2', '2027-02-01')).toMatchObject({ from: '2027-01-18', to: '2027-05-31', y0: 2026 });
    expect(termRange(s, 'year', '2026-12-04')).toMatchObject({ from: '2026-09-05', to: '2027-05-31' });
  });
  it('grade and week key', () => { expect(gradeOf('10A1')).toBe(10); expect(gradeOf('Lớp Lá')).toBe(0); expect(isoWeekKey('2026-12-07')).toBe('2026-W50'); });
});

describe('M1 with school header', () => {
  const p = parts(buildAttendanceWorkbook({ ...sample(), opts }));
  it('header, Times New Roman, no Thông tư 32', () => {
    const s1 = p['xl/worksheets/sheet1.xml']!;
    expect(s1).toContain('SỞ GD&amp;ĐT ĐÀ NẴNG');
    expect(s1).toContain('TRƯỜNG THPT NGUYỄN THỊ MINH KHAI');
    expect(s1).toContain('Đà Nẵng, ngày 4 tháng 12 năm 2026');
    expect(s1).toContain('XÁC NHẬN CỦA BAN GIÁM HIỆU');
    expect(p['xl/styles.xml']).toContain('<name val="Times New Roman"/>');
    expect(JSON.stringify(p)).not.toMatch(/Thông tư 32|TT ?32/);
  });
  it('totals block under the grid are formulas', () => {
    const s1 = p['xl/worksheets/sheet1.xml']!;
    expect(s1).toContain('<f>45-COUNTIF(D9:D53,&quot;P&quot;)-COUNTIF(D9:D53,&quot;K&quot;)</f>');
    expect(s1).toContain('Tỉ lệ chuyên cần lớp (%)');
  });
  it('BGH toggle off', () => { expect(parts(buildAttendanceWorkbook({ ...sample(), opts: { ...opts, bgh: false } }))['xl/worksheets/sheet1.xml']).not.toContain('XÁC NHẬN CỦA BAN GIÁM HIỆU'); });
  it('50 students still fit one page tall; 51 do not', () => {
    expect(parts(buildAttendanceWorkbook({ ...sample(2026, 12, 50), opts }))['xl/worksheets/sheet1.xml']).toContain('fitToHeight="1"');
    expect(parts(buildAttendanceWorkbook({ ...sample(2026, 12, 51), opts }))['xl/worksheets/sheet1.xml']).toContain('fitToHeight="0"');
  });
});

describe('M2 term summary', () => {
  const inp = { ...sample(2026, 12, 50), term: 'hk1' as const, ref: '2026-12-04', opts };
  const p = parts(buildTermWorkbook(inp));
  const s1 = p['xl/worksheets/sheet1.xml']!;
  it('one portrait page, totals are formulas, 45-buổi column for THCS/THPT', () => {
    expect(s1).toContain('orientation="portrait" fitToWidth="1" fitToHeight="1"');
    expect(s1).toContain('<f>C8+D8</f>');
    expect(s1).toContain('<f>SUM(C8:C57)</f>');
    expect(s1).toContain('Nghỉ cả năm');
    expect(s1).toContain('<is><t xml:space="preserve">=SUM(A1) Trần Đức</t></is>');
    expect(JSON.stringify(p)).not.toMatch(/Thông tư 32/);
  });
  it('copy columns: one tab-separated line per student in roster order', () => {
    const lines = termCopyColumns(inp).split('\n');
    expect(lines).toHaveLength(50);
    expect(lines.every((l) => /^\d+\t\d+$/.test(l))).toBe(true);
  });
  it('primary school has no 45-buổi column', () => {
    const t = { ...inp }; t.cls = { ...inp.cls, settings: { ...inp.cls.settings, level: 'tieu_hoc' } };
    expect(parts(buildTermWorkbook(t))['xl/worksheets/sheet1.xml']).not.toContain('Nghỉ cả năm');
  });
});

describe('M3 week report', () => {
  const inp = { ...sample(2026, 12, 50), ref: '2026-12-08', opts };
  const p = parts(buildWeekWorkbook(inp));
  const s1 = p['xl/worksheets/sheet1.xml']!;
  it('_ea_meta is a veryHidden sheet whose JSON matches the numbers on the visible sheet', () => {
    expect(p['xl/workbook.xml']).toContain('name="_ea_meta" sheetId="2" state="veryHidden"');
    const meta = JSON.parse(/<t xml:space="preserve">(\{.*?\})<\/t>/.exec(p['xl/worksheets/sheet2.xml']!.replace(/&quot;/g, '"'))![1]!) as EaMeta;
    expect(meta).toMatchObject({ v: 1, classId: 'c1', className: '10A1', grade: 10, week: '2026-W50' });
    expect(meta.days).toHaveLength(6);
    const num = (re: RegExp) => Number(re.exec(s1)![1]);
    // visible "Cộng tuần" cached values (column H) equal the sums of the meta
    expect(num(/<c r="H11"[^>]*><f>[^<]*<\/f><v>(\d+)<\/v>/)).toBe(meta.days.reduce((a, d) => a + d.present, 0));
    expect(num(/<c r="H12"[^>]*><f>[^<]*<\/f><v>(\d+)<\/v>/)).toBe(meta.days.reduce((a, d) => a + d.P, 0));
    expect(num(/<c r="H13"[^>]*><f>[^<]*<\/f><v>(\d+)<\/v>/)).toBe(meta.days.reduce((a, d) => a + d.K, 0));
    expect(num(/<c r="B10"[^>]*><v>(\d+)<\/v>/)).toBe(meta.days[0]!.enrolled);
    expect(meta.days.every((d) => d.present === d.enrolled - d.P - d.K)).toBe(true);
  });
  it('totals are formulas; names with codes; no Thông tư 32', () => {
    expect(s1).toContain('<f>SUM(B11:G11)</f>');
    expect(s1).toMatch(/\((P|K|T 07:18)\)/);
    expect(JSON.stringify(p)).not.toMatch(/Thông tư 32/);
  });
  it('a week with no sessions still builds', () => {
    const e = { ...inp, sessions: [], marks: [] };
    const q = parts(buildWeekWorkbook(e));
    expect(JSON.parse(/<t xml:space="preserve">(\{.*?\})<\/t>/.exec(q['xl/worksheets/sheet2.xml']!.replace(/&quot;/g, '"'))![1]!).days).toEqual([]);
  });
});

// `XLSX_DIR=/tmp/x npx vitest --run exports` writes M1/M2/M3 for 45 and 50 students for the LibreOffice page check.
describe.skipIf(!process.env.XLSX_DIR)('sample files', () => {
  it('writes', async () => {
    const { writeFileSync } = await import('node:fs');
    for (const n of [45, 50]) {
      writeFileSync(`${process.env.XLSX_DIR}/m1-${n}.xlsx`, buildAttendanceWorkbook({ ...sample(2026, 12, n), opts }));
      writeFileSync(`${process.env.XLSX_DIR}/m2-${n}.xlsx`, buildTermWorkbook({ ...sample(2026, 12, n), term: 'year', ref: '2026-12-04', opts }));
      writeFileSync(`${process.env.XLSX_DIR}/m3-${n}.xlsx`, buildWeekWorkbook({ ...sample(2026, 12, n), ref: '2026-12-08', opts }));
    }
  });
});
