// Calls that create or change who is in a class (data.md §5). Each returns a result, never throws.
import { create } from 'zustand';
import { vi } from '../constants/vi';
import { addRemoteClass, markShared, replaceMembers } from '../db/actions';
import { db } from '../db/schema';
import type { Member, Role, SyncResponse } from '../types/attendance';
import { ApiError, call } from './api';
import { syncClass } from './engine';

export interface Result<T = object> { ok: boolean; error?: string; data?: T }

export function errorText(e: unknown): string {
  if (!(e instanceof ApiError)) return vi.errors.generic;
  if (e.status === 0) return vi.errors.network;
  if (e.code === 'bad_request' && e.message) return e.message; // the Worker's own Vietnamese reason (bugs-1.0 #4)
  if (e.code === 'invalid_code') return vi.errors.codeInvalid;
  if (e.code === 'device_taken') return vi.errors.deviceTaken;
  if (e.code === 'revoked') return vi.errors.revoked;
  if (e.code === 'rate_limited') return vi.errors.tooMany;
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
    const students = await db.students.where('classId').equals(classId).toArray();
    const body = { cls: { id: cls.id, name: cls.name, settings: cls.settings, createdAt: cls.createdAt, hlc: cls.hlc }, students };
    const r = await call<{ token: string; memberId: string; recoveryCode: string }>('POST', '/classes', { body });
    await markShared(classId, r.token, r.memberId);
    useRecovery.getState().show(r.recoveryCode, cls.name);
    void syncClass(classId, true);
    return { ok: true, data: { recoveryCode: r.recoveryCode } };
  } catch (e) { return fail(e); }
}

interface Joined { classId: string; token: string; memberId: string; role: Role; group?: number }

/** Invite code → this device becomes a member (class / group / owner). */
export async function joinWithCode(code: string, name: string): Promise<Result<{ classId: string }>> {
  try {
    const r = await call<Joined & SyncResponse>('POST', '/join', { body: { code, name } });
    await addRemoteClass(r, r);
    void syncClass(r.classId, true); // remaining pages, if the snapshot was truncated
    return { ok: true, data: { classId: r.classId } };
  } catch (e) { return fail(e); }
}

/** Recovery code → a new owner device with the whole class. */
export async function recoverWithCode(code: string): Promise<Result<{ classId: string }>> {
  try {
    const r = await call<{ classId: string; token: string; memberId: string }>('POST', '/recover', { body: { recoveryCode: code } });
    const first = await call<SyncResponse>('POST', `/classes/${r.classId}/sync`, { token: r.token, body: { cursor: 0, ops: [] } });
    await addRemoteClass({ ...r, role: 'owner' }, first);
    void syncClass(r.classId, true);
    return { ok: true, data: { classId: r.classId } };
  } catch (e) { return fail(e); }
}

export type InviteRole = { role: 'owner' | 'class' } | { role: 'group'; group: number };

export async function createInvite(classId: string, role: InviteRole, label: string): Promise<Result<{ code: string; expiresAt: number }>> {
  const cls = await db.classes.get(classId);
  if (!cls?.token) return { ok: false, error: vi.errors.generic };
  try {
    const data = await call<{ code: string; expiresAt: number }>('POST', `/classes/${classId}/invites`, { token: cls.token, body: { ...role, label } });
    return { ok: true, data };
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
