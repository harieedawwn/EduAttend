// This device's student identity: the non-extractable ECDSA key pair lives in IndexedDB `meta.studentKey` (qr.md §1).
import { getMeta, setMeta, db } from '../../db/schema';
import { addRemoteClass } from '../../db/actions';
import { vi } from '../../constants/vi';
import { call, ApiError } from '../../sync/api';
import { errorText, type Result } from '../../sync/share';
import { syncClass } from '../../sync/engine';
import { openResponse, ownNames, saveOwnName } from '../../sync/keys';
import { exportPub, generateKeyPair, thumbprint } from '../../lib/qr-crypto';
import type { SyncResponse } from '../../types/attendance';

export interface StudentIdentity { classId: string; studentId: string; pair: CryptoKeyPair; jkt: string; token: string }

const keyOf = (classId: string) => `studentKey:${classId}`;

/** One key per class (bugs-1.0 #11). The old single `studentKey` is moved to the class it belongs to on first read. */
export async function loadIdentity(classId: string): Promise<StudentIdentity | undefined> {
  const legacy = await getMeta<StudentIdentity | undefined>('studentKey', undefined);
  if (legacy) {
    if (!(await getMeta<StudentIdentity | undefined>(keyOf(legacy.classId), undefined))) await setMeta(keyOf(legacy.classId), legacy);
    await db.meta.delete('studentKey');
  }
  return getMeta<StudentIdentity | undefined>(keyOf(classId), undefined);
}

interface Joined { classId: string; token: string; memberId: string; studentId: string; payload?: string }

/** Activation code → key pair made on this device → server binds the public key → class + identity saved. */
export async function activate(code: string): Promise<Result<{ classId: string }>> {
  try {
    const pair = await generateKeyPair();
    const devicePub = await exportPub(pair.publicKey);
    const jkt = await thumbprint(devicePub);
    const r = await call<Joined & SyncResponse>('POST', '/join', { body: { code, name: vi.onboarding.who.student, devicePub, jkt } });
    await saveOwnName(r.classId, r.studentId, code, r.payload); // P18: own name + class name, opened by the code
    await addRemoteClass({ classId: r.classId, token: r.token, memberId: r.memberId, role: 'student' }, await openResponse(r.classId, r));
    await setMeta(keyOf(r.classId), { classId: r.classId, studentId: r.studentId, pair, jkt, token: r.token } satisfies StudentIdentity);
    void syncClass(r.classId, true);
    return { ok: true, data: { classId: r.classId } };
  } catch (e) {
    if (e instanceof ApiError && e.code === 'already_activated') return { ok: false, error: vi.errors.codeInvalid };
    return { ok: false, error: errorText(e) };
  }
}

export interface MeMark { sessionId: string; date: string; slot: string; status: string; time?: string; reason?: string }
export interface MeInfo { name: string; className: string; marks: MeMark[] }

/** GET /me: today's line and the last 30 days. Offline → undefined (the card still works). */
export async function fetchMe(classId: string): Promise<MeInfo | undefined> {
  const cls = await db.classes.get(classId);
  if (!cls?.token) return undefined;
  try {
    const me = await call<MeInfo>('GET', '/me', { token: cls.token });
    const own = await ownNames(classId); // encrypted classes answer with ciphertext names
    return own ? { ...me, ...own } : me;
  } catch { return undefined; }
}
