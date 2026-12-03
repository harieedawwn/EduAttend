// Redeem an invite / activation / recovery code (data.md §5). Student activation makes the device key (features/card/identity.ts).
import { joinWithCode, recoverWithCode } from '../../sync/share';
import { activate } from '../card/identity';

export type JoinKind = 'officer' | 'student' | 'recover';
export interface JoinResult { ok: boolean; error?: string; classId?: string }

/** Server codes: invite/activation 8 chars (XXXX-XXXX), recovery 12. */
export const CODE_LEN: Record<JoinKind, number> = { officer: 8, student: 8, recover: 12 };

export async function join(kind: JoinKind, code: string, name: string): Promise<JoinResult> {
  if (kind === 'student') { const a = await activate(code); return a.ok ? { ok: true, classId: a.data?.classId } : { ok: false, error: a.error }; }
  const r = kind === 'recover' ? await recoverWithCode(code) : await joinWithCode(code, name);
  return r.ok ? { ok: true, classId: r.data?.classId } : { ok: false, error: r.error };
}

/** Normalise a typed code: upper-case, drop dashes/spaces, I,L → 1, O → 0, drop U (the server does the same). */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0').replace(/U/g, '').slice(0, 12);
}

/** Display form: groups of 4. */
export const formatCode = (c: string) => c.replace(/[\s-]/g, '').match(/.{1,4}/g)?.join('-') ?? c;
