// Class key flows on this device (spec v2 §3): ask the owner device for K, answer such requests,
// and set this member's name once it can be encrypted.
import { vi } from '../constants/vi';
import { db, getMeta, setMeta } from '../db/schema';
import { classKey, rawClassKey, saveClassKey } from '../crypto/store';
import { openPull, sealMemberName, type OpenCtx } from '../crypto/rows';
import { answerRequest, exportPublic, newRequestPair, openAnswer, type KeyAnswer } from '../crypto/wrap';
import type { SyncResponse } from '../types/attendance';
import { call } from './api';

interface KeyReq { pair: CryptoKeyPair; sent: boolean }
const reqKey = (id: string) => `keyReq:${id}`;
/** Members this owner device may answer: those of the class when it was encrypted (one answer each). */
export const allowKey = (id: string) => `keyAllow:${id}`;
const nameKey = (id: string) => `pendingName:${id}`;

/** How pulled rows of this class are opened on this device. */
export async function openCtx(classId: string): Promise<OpenCtx> {
  return { key: await classKey(classId), unreadable: vi.sync.unreadable };
}

export async function openResponse<T extends Omit<SyncResponse, 'rejected'>>(classId: string, r: T): Promise<T> {
  return openPull(await openCtx(classId), r);
}

/** 409 need_key. Uses the owner's answer when there is one, else asks (once). True when K is now here. */
export async function onNeedKey(classId: string, token: string, memberId: string, answer: KeyAnswer | null): Promise<boolean> {
  let req = await getMeta<KeyReq | undefined>(reqKey(classId), undefined);
  if (answer && req) {
    try {
      await saveClassKey(classId, await openAnswer(req.pair.privateKey, classId, memberId, answer));
      await db.meta.delete(reqKey(classId));
      await db.classes.update(classId, { enc: true, keyWait: false });
      return true;
    } catch { req = undefined; } // answer for an older request: ask again
  }
  if (!req) { req = { pair: await newRequestPair(), sent: false }; await setMeta(reqKey(classId), req); }
  if (!req.sent) {
    await call('POST', `/classes/${classId}/me`, { token, body: { keyPub: await exportPublic(req.pair.publicKey) } });
    await setMeta(reqKey(classId), { ...req, sent: true });
  }
  await db.classes.update(classId, { enc: true, keyWait: true });
  return false;
}

/** Owner device: wrap K for pending requests of members that were in the class before it was encrypted. */
export async function answerKeyRequests(classId: string, token: string, list: NonNullable<SyncResponse['keyRequests']>): Promise<void> {
  const allow = new Set(await getMeta<string[]>(allowKey(classId), []));
  const mine = list.filter((r) => allow.has(r.memberId));
  const raw = mine.length ? await rawClassKey(classId) : undefined;
  if (!raw) return;
  const answers = await Promise.all(mine.map(async (r) => ({ memberId: r.memberId, ...(await answerRequest(raw, classId, r.memberId, r.pub)) })));
  await call('POST', `/classes/${classId}/keys`, { token, body: { answers } });
  for (const a of answers) allow.delete(a.memberId);
  await setMeta(allowKey(classId), [...allow]);
}

/** The name typed at join: sent encrypted when the class is, kept until it can be sent. */
export async function sendName(classId: string, name?: string): Promise<void> {
  const cls = await db.classes.get(classId);
  const n = name ?? await getMeta<string | undefined>(nameKey(classId), undefined);
  if (!cls?.token || !cls.myMemberId || !n) return;
  const key = await classKey(classId);
  if (cls.enc && !key) { await setMeta(nameKey(classId), n); return; }
  try {
    const body = { name: key ? await sealMemberName(key, classId, cls.myMemberId, n) : n };
    await call('POST', `/classes/${classId}/me`, { token: cls.token, body });
    await db.meta.delete(nameKey(classId));
  } catch { await setMeta(nameKey(classId), n); }
}

