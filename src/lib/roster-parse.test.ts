import { zipSync, strToU8 } from 'fflate';
import { cleanName, countTooLong, parsePaste, parseXlsx, parseCsv } from './roster-parse';

describe('parsePaste', () => {
  it('strips numbering, tabs, headers, blanks, ALL CAPS', () => {
    const t = ['STT\tHọ và tên', '1. Nguyễn Văn An', '02 - TRẦN THỊ ÁNH', '3)\tLê Minh Đức\t10A1', '', '   ', '4  Phạm  Hoàng   Bảo Ngọc'].join('\n');
    expect(parsePaste(t)).toEqual(['Nguyễn Văn An', 'Trần Thị Ánh', 'Lê Minh Đức', 'Phạm Hoàng Bảo Ngọc']);
  });
  it('splits on semicolons and CRLF', () => expect(parsePaste('An Bình;Cao Dũng\r\nEm Hà')).toEqual(['An Bình', 'Cao Dũng', 'Em Hà']));
  it('handles 45 names', () => {
    const t = Array.from({ length: 45 }, (_, i) => `${i + 1}. HỌC SINH SỐ ${i + 1}`).join('\n');
    const r = parsePaste(t);
    expect(r).toHaveLength(45);
    expect(r[44]).toBe('Học Sinh Số 45');
  });
  it('skips bare numbers', () => expect(cleanName('12')).toBe(''));
});

function xlsx(strings: string[], rows: string[][]) {
  const sst = `<sst>${strings.map((s) => `<si><t>${s}</t></si>`).join('')}</sst>`;
  const sheet = `<worksheet><sheetData>${rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => `<c r="${'ABC'[ci]}${ri + 1}" t="s"><v>${strings.indexOf(v)}</v></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  return zipSync({ 'xl/sharedStrings.xml': strToU8(sst), 'xl/worksheets/sheet1.xml': strToU8(sheet) });
}

describe('parseXlsx', () => {
  it('takes the first text column with ≥ 2 words', () => {
    const rows = [['STT', 'Họ và tên'], ['1', 'Nguyễn Văn An'], ['2', 'Trần Thị Bình']];
    const all = [...new Set(rows.flat())];
    expect(parseXlsx(xlsx(all, rows))).toEqual(['Nguyễn Văn An', 'Trần Thị Bình']);
  });
  it('rejects garbage', () => expect(() => parseXlsx(new Uint8Array([1, 2, 3]))).toThrow());
});

describe('parseCsv', () => {
  it('reads the name column', () => expect(parseCsv('STT,Họ tên\n1,An Bình\n2,Cao Dũng')).toEqual(['An Bình', 'Cao Dũng']));
});

describe('limits and formula-like lines (bugs-1.0 #4, #23)', () => {
  it('cuts names over 100 characters and counts them', () => {
    const long = 'Nguyễn '.repeat(20);
    expect(parsePaste(long)[0]!.length).toBeLessThanOrEqual(100);
    expect(countTooLong(`${long}\nLê An`)).toBe(1);
  });
  it('keeps @SUM(1,1) as typed', () => expect(parsePaste('@SUM(1,1)\nNGUYỄN AN')).toEqual(['@SUM(1,1)', 'Nguyễn An']));
});
