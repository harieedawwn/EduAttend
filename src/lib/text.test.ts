import { caseName, fold, shortName, shortNames, titleCaseVi } from './text';

describe('fold', () => {
  it('is accent-insensitive with đ → d', () => {
    expect(fold('Tuấn')).toBe('tuan');
    expect(fold('Đức')).toBe('duc');
    expect(fold('Nguyễn')).toBe('nguyen');
    expect(fold('ĐẶNG')).toBe('dang');
    expect(fold('Nguyễn Phạm Hoàng Bảo Ngọc')).toContain('bao ngoc');
  });
  it('matches search terms', () => {
    expect(fold('Trần Anh Tuấn').includes(fold('tuan'))).toBe(true);
    expect(fold('Lê Minh Đức').includes(fold('duc'))).toBe(true);
  });
});

describe('shortName', () => {
  it('uses the given name', () => expect(shortName('Nguyễn Văn An')).toBe('An'));
  it('uses the last two words when the given name is duplicated', () => {
    const all = ['Trần Khánh Linh', 'Lê Mai Linh', 'Phạm Văn An'];
    expect(shortName('Trần Khánh Linh', all)).toBe('Khánh Linh');
    expect(shortName('Lê Mai Linh', all)).toBe('Mai Linh');
    expect(shortName('Phạm Văn An', all)).toBe('An');
  });
  it('treats accents-only differences as the same name', () => {
    expect(shortName('Vũ Hà Anh', ['Vũ Hà Anh', 'Đỗ Mai Ảnh'])).toBe('Hà Anh');
  });
  it('handles one word and long names', () => {
    expect(shortName('Linh')).toBe('Linh');
    expect(shortName('Nguyễn Phạm Hoàng Bảo Ngọc')).toBe('Ngọc');
  });
});

describe('titleCaseVi', () => {
  it('title-cases ALL CAPS', () => expect(titleCaseVi('NGUYỄN VĂN ĐỨC')).toBe('Nguyễn Văn Đức'));
  it('collapses spaces', () => expect(titleCaseVi('  trần   thị  ÁNH ')).toBe('Trần Thị Ánh'));
});

describe('shortNames (bugs-1.0 #22)', () => {
  it('given name when unique', () => expect(shortNames(['Nguyễn Văn An', 'Lê Thị Bình'])).toEqual(['An', 'Bình']));
  it('middle + given when the given name repeats', () => expect(shortNames(['Trần Khánh Linh', 'Lê Mai Linh'])).toEqual(['Khánh Linh', 'Mai Linh']));
  it('identical full names get (2)', () => expect(shortNames(['Lê Mai Linh', 'Lê Mai Linh', 'Phạm An'])).toEqual(['Mai Linh', 'Mai Linh (2)', 'An']));
});

describe('caseName (bugs-1.0 #23)', () => {
  it('title-cases ALL CAPS letters', () => expect(caseName('NGUYỄN VĂN AN')).toBe('Nguyễn Văn An'));
  it('keeps text with symbols as typed', () => { expect(caseName('@SUM(1,1)')).toBe('@SUM(1,1)'); expect(caseName('=A1+B2')).toBe('=A1+B2'); });
});
