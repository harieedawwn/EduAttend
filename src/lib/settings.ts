// Class settings defaults and the 1.x → 2.0 reading rules (spec v2 §2). Pure.
import type { ClassSettings } from '../types/attendance';

export const DEFAULT_SEM2_START = '01-18';
export const DEFAULT_YEAR_END = '05-31';
export const DEFAULT_YEAR_START = '09-05';

/** 'map' (1.x seat map) reads as 'list'; missing 2.0 fields get their defaults. Stored classes are never rewritten by this. */
export function normalizeSettings(s: ClassSettings): ClassSettings {
  return { ...s, view: s.view === 'map' ? 'list' : s.view, sem2Start: s.sem2Start ?? DEFAULT_SEM2_START, yearEnd: s.yearEnd ?? DEFAULT_YEAR_END };
}
