// Owner calls for activation codes (data.md §5). Never throws: returns a Result.
import { vi } from '../../constants/vi';
import { db } from '../../db/schema';
import { call } from '../../sync/api';
import { errorText, type Result } from '../../sync/share';
import { syncClass } from '../../sync/engine';

export interface ActivationCode { studentId: string; code: string; expiresAt: number }
export const ACTIVATION_DAYS = 14;

/** Codes for these students (the server skips anyone already activated). */
export async function makeActivationCodes(classId: string, studentIds: string[]): Promise<Result<ActivationCode[]>> {
  const cls = await db.classes.get(classId);
  if (!cls?.token) return { ok: false, error: vi.students.needShared };
  try {
    const data = await call<ActivationCode[]>('POST', `/classes/${classId}/activation`, { token: cls.token, body: { studentIds } });
    return { ok: true, data };
  } catch (e) { return { ok: false, error: errorText(e) }; }
}

/** "Đổi máy": unbind the old key, revoke the old device, return a fresh code. */
export async function changeDevice(classId: string, studentId: string): Promise<Result<ActivationCode>> {
  const cls = await db.classes.get(classId);
  if (!cls?.token) return { ok: false, error: vi.students.needShared };
  try {
    const data = await call<ActivationCode>('POST', `/classes/${classId}/students/${studentId}/reset-device`, { token: cls.token });
    void syncClass(classId, true); // pull the cleared key
    return { ok: true, data };
  } catch (e) { return { ok: false, error: errorText(e) }; }
}
