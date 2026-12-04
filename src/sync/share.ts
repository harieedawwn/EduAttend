// Calls that create or change who is in a class (data.md §5). Each returns a result, never throws.
import { create } from 'zustand';
import { vi } from '../constants/vi';
import { addRemoteClass, markShared, replaceMembers } from '../db/actions';
import { db } from '../db/schema';
import type { Member, Role, SyncResponse } from '../types/attendance';
import { ApiError, call } from './api';
import { syncClass } from './engine';
import { classKey, newClassKey, rawClassKey, saveClassKey } from '../crypto/store';
import { sealClassName, sealStudent } from '../crypto/rows';
import { unwrapWithCode } from '../crypto/wrap';
import { keyCode } from './codes';
import { openResponse, sendName } from './keys';

export interface Result<T = object> { ok: boolean; error?: string; data?: T }

export function errorText(e: unknown): string {
  if (!(e instanceof ApiError)) return vi.errors.generic;
  if (e.status === 0) return vi.errors.network;
  if (e.code === 'bad_request' && e.message) return e.message; // the Worker's own Vietnamese reason (bugs-1.0 #4)
  if (e.code === 'invalid_code') return vi.errors.codeInvalid;
  if (e.code === 'device_taken') return vi.errors.deviceTaken;
  if (e.code === 'revoked') return vi.errors.revoked;
  if (e.code === 'rate_limited') return vi.errors.tooMany;
  if (e.code === 'need_key') return vi.sync.keyWait;
  return vi.errors.generic;
}

const fail = (e: unknown): Result<never> => ({ ok: false, error: errorText(e) });

/** Recovery code shown once after a class goes online (RecoveryHost reads it). */
export const useRecovery = create<{ code?: string; className?: string; show: (code: string, className: string) => void; clear: () => void }>((set) => ({
  show: (code, className) => set({ code, className }),
  clear: () => set({ code: undefined, className: undefined }),
}));

/** Local class → server (POST /classes). Pending ops follow through normal sync. */
export async function shareClass(classId: string): Promise<Result<{ recoveryCode: string }>> {
  const cls = await db.classes.get(classId);
  if (!cls) return { ok: false, error: vi.errors.generic };
  if (cls.token) return { ok: true };
  try {
    // P18: the class goes online end-to-end encrypted; K is stored here before anything is sent
    if (!(await rawClassKey(classId))) await newClassKey(classId);
    const key = (await classKey(classId))!;
    const rec = await keyCode(classId, 12);
    const students = await Promise.all((await db.students.where('classId').equals(classId).toArray()).map((s) => sealStudent(key, s)));
    const body = {
      cls: { id: cls.id, name: await sealClassName(key, cls.id, cls.name), settings: cls.settings, createdAt: cls.createdAt, hlc: cls.hlc },
      students, enc: true, recovery: { hash: rec.hash, wrapped: rec.wrapped },
    };
    const r = await call<{ token: string; memberId: string }>('POST', '/classes', { body });
    await markShared(classId, r.token, r.memberId);
    await db.classes.update(classId, { enc: true });
    useRecovery.getState().show(rec.code, cls.name);
    void syncClass(classId, true);
    return { ok: true, data: { recoveryCode: rec.code } };
  } catch (e) { return fail(e); }
}

interface Joined { classId: string; token: string; memberId: string; role: Role; group?: number; enc?: boolean; wrapped?: string }

/** A code that came with the class key wrapped: unwrap and keep K (a bad unwrap leaves the key request path). */
async function keepKey(classId: string, code: string, wrapped?: string): Promise<void> {
  if (!wrapped) return;
  try { await saveClassKey(classId, await unwrapWithCode(wrapped, code, classId)); } catch { /* asks the owner device on first sync */ }
}

/** Invite code → this device becomes a member (class / group / owner). */
export async function joinWithCode(code: string, name: string): Promise<Result<{ classId: string }>> {
  try {
    // no name in /join: it goes encrypted to POST /classes/:id/me once the key is here (sendName)
    const r = await call<Joined & SyncResponse>('POST', '/join', { body: { code } });
    await keepKey(r.classId, code, r.wrapped);
    await addRemoteClass(r, await openResponse(r.classId, r));
    await db.classes.update(r.classId, { enc: !!r.enc });
    await sendName(r.classId, name.trim() || undefined);
    void syncClass(r.classId, true); // remaining pages, if the snapshot was truncated
    return { ok: true, data: { classId: r.classId } };
  } catch (e) { return fail(e); }
}

/** Recovery code → a new owner device with the whole class. */
export async function recoverWithCode(code: string): Promise<Result<{ classId: string }>> {
  try {
    const r = await call<{ classId: string; token: string; memberId: string; enc?: boolean; wrapped?: string }>('POST', '/recover', { body: { recoveryCode: code } });
    await keepKey(r.classId, code, r.wrapped);
    const hasKey = !!(await classKey(r.classId));
    const first = await call<SyncResponse>('POST', `/classes/${r.classId}/sync`, { token: r.token, body: { cursor: 0, ops: [], hasKey } });
    await addRemoteClass({ ...r, role: 'owner' }, await openResponse(r.classId, first));
    await db.classes.update(r.classId, { enc: !!r.enc });
    void syncClass(r.classId, true);
    return { ok: true, data: { classId: r.classId } };
  } catch (e) { return fail(e); }
}

export type InviteRole = { role: 'owner' | 'class' } | { role: 'group'; group: number };

export async function createInvite(classId: string, role: InviteRole, label: string): Promise<Result<{ code: string; expiresAt: number }>> {
  const cls = await db.classes.get(classId);
  if (!cls?.token) return { ok: false, error: vi.errors.generic };
  try {
    const { code, hash, wrapped } = await keyCode(classId, 8); // made here: the server only gets the hash (P18)
    const data = await call<{ expiresAt: number }>('POST', `/classes/${classId}/invites`, { token: cls.token, body: { ...role, label, hash, wrapped } });
    return { ok: true, data: { code, expiresAt: data.expiresAt } };
  } catch (e) { return fail(e); }
}

/** Fresh member list (with lastSeenAt) into the local table. Offline: keep what we have. */
export async function refreshMembers(classId: string): Promise<void> {
  const cls = await db.classes.get(classId);
  if (!cls?.token) return;
  try { await replaceMembers(classId, await call<Member[]>('GET', `/classes/${classId}/members`, { token: cls.token })); } catch { /* offline */ }
}

export async function revokeMember(classId: string, memberId: string): Promise<Result> {
  const cls = await db.classes.get(classId);
  if (!cls?.token) return { ok: false, error: vi.errors.generic };
  try {
    await call('POST', `/classes/${classId}/members/${memberId}/revoke`, { token: cls.token });
    await refreshMembers(classId);
    return { ok: true };
  } catch (e) { return fail(e); }
}
