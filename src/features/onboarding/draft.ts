// Draft of the class being set up (pure functions, tested).
import type { NewStudent } from '../../db/actions';
import { titleCaseVi, isAllCaps } from '../../lib/text';

export interface DraftRow { key: string; name: string }
export interface Draft {
  name: string;
  groups: number;
  lists: DraftRow[][];
  /** keys tagged lớp trưởng (max 2) */
  lop: string[];
  /** tổ → key of its tổ trưởng */
  to: Record<number, string>;
}

let n = 0;
export const newRow = (name = ''): DraftRow => ({ key: `r${++n}`, name });
export const emptyDraft = (): Draft => ({ name: '', groups: 4, lists: [[], [], [], []], lop: [], to: {} });

export function setGroups(d: Draft, groups: number): Draft {
  const lists = Array.from({ length: groups }, (_, i) => d.lists[i] ?? []);
  // students of removed tổ move to the last remaining one
  const extra = d.lists.slice(groups).flat();
  if (extra.length) lists[groups - 1] = [...lists[groups - 1]!, ...extra];
  const to = Object.fromEntries(Object.entries(d.to).filter(([g]) => Number(g) <= groups));
  return { ...d, groups, lists, to };
}

export function addNames(d: Draft, group: number, names: string[]): Draft {
  const lists = [...d.lists];
  const cur = (lists[group - 1] ?? []).filter((r) => r.name.trim());
  lists[group - 1] = [...cur, ...names.map((x) => newRow(isAllCaps(x) ? titleCaseVi(x) : x))];
  return { ...d, lists };
}

export const tagOf = (d: Draft, group: number, key: string): 'lop_truong' | 'to_truong' | undefined =>
  d.lop.includes(key) ? 'lop_truong' : d.to[group] === key ? 'to_truong' : undefined;

/** none → tổ trưởng → lớp trưởng (if fewer than 2) → none */
export function cycleTag(d: Draft, group: number, key: string): Draft {
  const cur = tagOf(d, group, key);
  const to = { ...d.to };
  let lop = d.lop;
  if (!cur) { to[group] = key; return { ...d, to }; }
  if (cur === 'to_truong') {
    delete to[group];
    if (lop.length < 2) lop = [...lop, key];
    return { ...d, to, lop };
  }
  return { ...d, lop: lop.filter((k) => k !== key) };
}

export function toStudents(d: Draft): NewStudent[] {
  const out: NewStudent[] = [];
  d.lists.slice(0, d.groups).forEach((rows, gi) => rows.forEach((r) => {
    if (!r.name.trim()) return;
    const roleTag = d.lop.includes(r.key) ? 'lop_truong' as const : d.to[gi + 1] === r.key ? 'to_truong' as const : undefined;
    out.push({ name: r.name, group: gi + 1, ...(roleTag ? { roleTag } : {}) });
  }));
  return out;
}
