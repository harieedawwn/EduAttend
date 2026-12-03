import { fold, shortName, titleCaseVi } from './text';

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
