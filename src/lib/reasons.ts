// Reason chips (spec v2 §2). The wire keeps the 1.1 single `reason` as a mirror of reasons[0].
import type { Mark, Reason, ReasonCode } from '../types/attendance';

export const ABSENCE_REASONS: readonly ReasonCode[] = ['co_don', 'gia_dinh', 'suc_khoe', 'viec_truong', 'thoi_tiet', 'khac'];
export const LATE_REASONS: readonly ReasonCode[] = ['ket_xe', 'hong_xe', 'mua_bao', 'gia_dinh', 'ngu_quen', 'khac'];

const FROM_LEGACY: Record<Reason, ReasonCode> = { om: 'suc_khoe', gia_dinh: 'gia_dinh', khac: 'khac' };
const TO_LEGACY: Partial<Record<ReasonCode, Reason>> = { suc_khoe: 'om', gia_dinh: 'gia_dinh' };

/** What a 1.1 client understands of a 2.0 code. */
export const legacyReason = (c: ReasonCode): Reason => TO_LEGACY[c] ?? 'khac';

/** Reasons of a mark, whoever wrote it: 2.0 `reasons`, else the 1.1 `reason`. */
export function reasonsOf(m: Pick<Mark, 'reason' | 'reasons'>): ReasonCode[] {
  if (m.reasons?.length) return m.reasons;
  return m.reason ? [FROM_LEGACY[m.reason]] : [];
}

/** The fields to store for a chosen list (de-duplicated, order kept): `reasons` + the legacy mirror. */
export function reasonFields(codes: readonly ReasonCode[]): Pick<Mark, 'reason' | 'reasons'> {
  const list = [...new Set(codes)];
  return list.length ? { reasons: list, reason: legacyReason(list[0]!) } : {};
}
