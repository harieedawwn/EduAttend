// Redeem an invite / activation code. P06 implements the real call; until then it behaves as "no connection".
import { vi } from '../../constants/vi';

export type JoinKind = 'officer' | 'student';
export interface JoinResult { ok: boolean; error?: string; classId?: string }

/** Stub: P06 replaces this with the Worker call. */
export async function join(_kind: JoinKind, _code: string, _name: string): Promise<JoinResult> {
  return { ok: false, error: vi.errors.network };
}

/** Normalise a typed code: upper-case, drop dashes/spaces, I,L → 1, O → 0. */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0').slice(0, 6);
}
