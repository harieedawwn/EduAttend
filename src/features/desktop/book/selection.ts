// Edit-mode cursor and range for the register grid. Pure.
import type { MarkStatus } from '../../../types/attendance';

export interface Pos { r: number; c: number }
export interface Sel { anchor: Pos; focus: Pos }
export interface Box { r0: number; r1: number; c0: number; c1: number }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const at = (p: Pos): Sel => ({ anchor: p, focus: p });
export const box = (s: Sel): Box => ({
  r0: Math.min(s.anchor.r, s.focus.r), r1: Math.max(s.anchor.r, s.focus.r),
  c0: Math.min(s.anchor.c, s.focus.c), c1: Math.max(s.anchor.c, s.focus.c),
});

/** Arrow move; Shift keeps the anchor and grows the range. */
export function move(s: Sel, dr: number, dc: number, rows: number, cols: number, extend = false): Sel {
  const focus = { r: clamp(s.focus.r + dr, 0, rows - 1), c: clamp(s.focus.c + dc, 0, cols - 1) };
  return extend ? { anchor: s.anchor, focus } : at(focus);
}

export function cellsOf(s: Sel): Pos[] {
  const b = box(s);
  const out: Pos[] = [];
  for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) out.push({ r, c });
  return out;
}

/** P = nghỉ có phép, K = nghỉ không phép, T = đi trễ (a late_ex stays late_ex), Delete/Backspace = có mặt. */
export function statusForKey(key: string, current?: MarkStatus): MarkStatus | null {
  const k = key.toLowerCase();
  if (k === 'p') return 'abs_ex';
  if (k === 'k') return 'abs_unex';
  if (k === 't') return current === 'late_ex' ? 'late_ex' : 'late_unex';
  if (key === 'Delete' || key === 'Backspace') return 'present';
  return null;
}

export const ARROWS: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
