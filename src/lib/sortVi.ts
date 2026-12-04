// Vietnamese name order (spec v2 §4.1): by tên (last word), then họ (first word), then đệm (the middle), NFC + 'vi' collation.
const collator = new Intl.Collator('vi', { sensitivity: 'variant' });

/** [tên, họ, đệm] of a full name; a one-word name has no họ or đệm. */
export function nameKey(full: string): [string, string, string] {
  const w = full.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  if (w.length <= 1) return [w[0] ?? '', '', ''];
  return [w[w.length - 1]!, w[0]!, w.slice(1, -1).join(' ')];
}

export function compareNames(a: string, b: string): number {
  const x = nameKey(a), y = nameKey(b);
  for (let i = 0; i < 3; i++) { const c = collator.compare(x[i]!, y[i]!); if (c) return c; }
  return 0;
}

/** Stable sort by name; `by` picks the name of an item. */
export const sortByName = <T,>(list: readonly T[], by: (t: T) => string): T[] => [...list].sort((p, q) => compareNames(by(p), by(q)));
