// Vietnamese text helpers: accent-insensitive search, short names, title case.

/** Lower-case, strip diacritics, đ/Đ → d (NFD does not decompose đ). */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);

/** Given name (last word); when `all` already holds the same given name, the last two words. */
export function shortName(full: string, all: readonly string[] = []): string {
  const w = words(full);
  if (w.length <= 1) return w[0] ?? '';
  const given = fold(w[w.length - 1]!);
  const dup = all.some((o) => o !== full && fold(words(o).at(-1) ?? '') === given);
  return dup ? w.slice(-2).join(' ') : w[w.length - 1]!;
}

/** Title-case each word with Vietnamese rules ("NGUYỄN văn AN" → "Nguyễn Văn An"). */
export function titleCaseVi(s: string): string {
  return words(s).map((w) => w.charAt(0).toLocaleUpperCase('vi') + w.slice(1).toLocaleLowerCase('vi')).join(' ');
}

/** True when the text has letters and none are lower-case. */
export const isAllCaps = (s: string) => /\p{L}/u.test(s) && s === s.toLocaleUpperCase('vi');
