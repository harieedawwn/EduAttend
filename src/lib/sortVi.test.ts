import { describe, expect, it } from 'vitest';
import { compareNames, nameKey, sortByName } from './sortVi';

const before = (a: string, b: string) => expect(compareNames(a, b), `${a} < ${b}`).toBeLessThan(0);

describe('sortVi', () => {
  it('nameKey = [tên, họ, đệm]', () => {
    expect(nameKey('Nguyễn Võ Gia Bảo')).toEqual(['Bảo', 'Nguyễn', 'Võ Gia']);
    expect(nameKey('  Lan ')).toEqual(['Lan', '', '']);
  });
  it('spec cases', () => {
    before('Nguyễn Võ Gia Bảo', 'Trần Gia Bảo'); // same tên, họ decides
    before('An', 'Ân'); before('Ân', 'Bảo');
    before('Dũng', 'Đạt'); // Đ after D
  });
  it('NFD input equals NFC input', () => {
    expect(compareNames('Nguyễn Văn Ân'.normalize('NFD'), 'Nguyễn Văn Ân')).toBe(0);
  });
  it('45 messy names: sorted by tên, stable, no throw', () => {
    const base = ['Nguyễn Phạm Hoàng Bảo Ngọc', 'Trần Minh Khoa', 'Lê Thị Thu Hà', 'Phạm Gia Huy', 'Võ Ngọc Anh Thư', 'Đặng Quốc Bảo', 'Bùi Thanh Tâm', 'Hoàng Đức Minh', 'Ngô Phương Linh', 'Dương Tuấn Kiệt', 'Lý Khánh Vy', 'Huỳnh Nhật Nam', 'Đạt', 'Dũng', 'An', 'Ân'];
    const names = Array.from({ length: 45 }, (_, i) => (i < base.length ? base[i]! : `${base[i % base.length]!.split(' ')[0]} ${['Thị', 'Văn', 'Hữu'][i % 3]} ${base[(i * 7) % base.length]!.split(' ').at(-1)}`));
    const out = sortByName(names, (n) => n);
    expect(out).toHaveLength(45);
    for (let i = 1; i < out.length; i++) expect(compareNames(out[i - 1]!, out[i]!)).toBeLessThanOrEqual(0);
    expect(out.indexOf('Đạt')).toBeGreaterThan(out.indexOf('Dũng'));
  });
});
