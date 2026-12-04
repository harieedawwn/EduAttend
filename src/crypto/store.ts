// Class keys on this device (spec v2 §3). K itself is stored non-extractable (encrypt/decrypt only);
// a copy sealed under a non-extractable device key lets an owner re-wrap K for a new code without
// raw key bytes ever resting in IndexedDB.
import { db, getMeta, setMeta } from '../db/schema';
import { pack, unpack, type Bytes } from './b64';
import { importClassKey, newRawKey } from './wrap';

interface Stored { key: CryptoKey; sealed: string }
const metaKey = (classId: string) => `classKey:${classId}`;
const cache = new Map<string, CryptoKey>();

async function deviceKey(): Promise<CryptoKey> {
  const k = await getMeta<CryptoKey | undefined>('deviceKey', undefined);
  if (k) return k;
  const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await setMeta('deviceKey', made);
  return made;
}

export async function saveClassKey(classId: string, raw: Bytes): Promise<CryptoKey> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = pack(iv, await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deviceKey(), raw));
  const key = await importClassKey(raw);
  await setMeta(metaKey(classId), { key, sealed } satisfies Stored);
  cache.set(classId, key);
  return key;
}

/** A new K for this class, stored before anything is sent (a lost response must not lose the key). */
export async function newClassKey(classId: string): Promise<Bytes> {
  const raw = newRawKey();
  await saveClassKey(classId, raw);
  return raw;
}

export async function classKey(classId: string): Promise<CryptoKey | undefined> {
  const hit = cache.get(classId);
  if (hit) return hit;
  const s = await getMeta<Stored | undefined>(metaKey(classId), undefined);
  if (s) cache.set(classId, s.key);
  return s?.key;
}

/** Raw K for wrapping (owner only, in memory for one call). */
export async function rawClassKey(classId: string): Promise<Bytes | undefined> {
  const s = await getMeta<Stored | undefined>(metaKey(classId), undefined);
  if (!s) return undefined;
  const { iv, ct } = unpack(s.sealed);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await deviceKey(), ct));
}

export async function dropClassKey(classId: string): Promise<void> {
  cache.delete(classId);
  await db.meta.delete(metaKey(classId));
}

/** Tests swap databases: forget cached keys. */
export const clearKeyCache = () => cache.clear();
