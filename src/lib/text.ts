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

/** Upper bounds shared with the Worker (validate.ts): longer names are refused by the server. */
export const NAME_MAX = 100;
export const CLASS_NAME_MAX = 40;

/** Title-case only ALL-CAPS lines made of letters and spaces; "@SUM(1,1)" and the like stay as typed (bugs-1.0 #23). */
export const caseName = (n: string): string => (isAllCaps(n) && /^[\p{L}\p{M}\p{N} .'’-]+$/u.test(n) ? titleCaseVi(n) : n);

/** Short names for a whole roster, in order: given name; else middle + given; else "(2)", "(3)" for identical ones (bugs-1.0 #22). */
export function shortNames(all: readonly string[]): string[] {
  const given = all.map((n) => words(n).at(-1) ?? '');
  const pair = all.map((n) => words(n).slice(-2).join(' '));
  const count = (l: string[]) => { const m = new Map<string, number>(); for (const x of l) m.set(fold(x), (m.get(fold(x)) ?? 0) + 1); return m; };
  const g = count(given), p = count(pair);
  const seen = new Map<string, number>();
  return all.map((_, i) => {
    if (g.get(fold(given[i]!)) === 1) return given[i]!;
    const key = fold(pair[i]!);
    if (p.get(key) === 1) return pair[i]!;
    const k = (seen.get(key) ?? 0) + 1;
    seen.set(key, k);
    return k === 1 ? pair[i]! : `${pair[i]!} (${k})`;
  });
}
