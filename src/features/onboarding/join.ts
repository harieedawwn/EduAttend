// Redeem an invite / recovery code (data.md §5).
import { joinWithCode, recoverWithCode } from '../../sync/share';

export type JoinKind = 'officer' | 'recover';
export interface JoinResult { ok: boolean; error?: string; classId?: string }

/** Server codes: invite 8 chars (XXXX-XXXX), recovery 12. */
export const CODE_LEN: Record<JoinKind, number> = { officer: 8, recover: 12 };

export async function join(kind: JoinKind, code: string, name: string): Promise<JoinResult> {
  const r = kind === 'recover' ? await recoverWithCode(code) : await joinWithCode(code, name);
  return r.ok ? { ok: true, classId: r.data?.classId } : { ok: false, error: r.error };
}

/** Normalise a typed code: upper-case, drop dashes/spaces, I,L → 1, O → 0, drop U (the server does the same). */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0').replace(/U/g, '').slice(0, 12);
}

/** Display form: groups of 4. */
export const formatCode = (c: string) => c.replace(/[\s-]/g, '').match(/.{1,4}/g)?.join('-') ?? c;
