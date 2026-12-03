import { describe, expect, it } from 'vitest';
import { fitName, pageCount, wrapLines } from './renderCards';

const mk = (px: number) => (s: string) => s.length * px * 0.6;

describe('printed card layout', () => {
  it('8 cards per page', () => {
    expect([0, 1, 8, 9, 45].map(pageCount)).toEqual([0, 1, 1, 2, 6]);
  });
  it('wraps long Vietnamese names by word and never exceeds the width', () => {
    const lines = wrapLines('Nguyễn Phạm Hoàng Bảo Ngọc', 150, mk(30));
    expect(lines.join(' ')).toBe('Nguyễn Phạm Hoàng Bảo Ngọc');
    for (const l of lines) expect(mk(30)(l)).toBeLessThanOrEqual(150);
  });
  it('cuts a single word wider than the line', () => {
    const lines = wrapLines('Nguyễnnnnnnnnnnnnnnnnn', 100, mk(20));
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join('')).toBe('Nguyễnnnnnnnnnnnnnnnnn');
  });
  it('shrinks the font until the name fits in the line budget', () => {
    const short = fitName('Lê An', 200, 6, mk);
    const long = fitName('Nguyễn Phạm Hoàng Bảo Ngọc Thục Quyên Anh', 200, 3, mk);
    expect(short.px).toBe(34);
    expect(long.lines.length).toBeLessThanOrEqual(3);
    expect(long.px).toBeLessThan(34);
  });
});
