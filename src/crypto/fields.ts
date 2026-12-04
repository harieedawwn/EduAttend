// Field encryption (spec v2 §3): `e1:<base64url(iv|ciphertext)>`, AES-GCM-256 with the class key,
// AAD = `classId|table|rowId|field` so a ciphertext cannot be moved to another row or column.
import { fromUtf8, pack, unpack, utf8 } from './b64';

export type Table = 'students' | 'members' | 'marks' | 'classes';
export const aad = (classId: string, table: Table, rowId: string, field: string) => `${classId}|${table}|${rowId}|${field}`;
export const markRowId = (sessionId: string, studentId: string) => `${sessionId}+${studentId}`;

export const isSealed = (v: unknown): v is string => typeof v === 'string' && v.startsWith('e1:');

export async function seal(key: CryptoKey, ad: string, plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8.encode(ad) }, key, utf8.encode(plain));
  return 'e1:' + pack(iv, ct);
}

/** Plain values (rows from before the class was encrypted) pass through; a bad ciphertext gives null. */
export async function open(key: CryptoKey | undefined, ad: string, v: string): Promise<string | null> {
  if (!isSealed(v)) return v;
  if (!key) return null;
  try {
    const { iv, ct } = unpack(v.slice(3));
    return fromUtf8.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: utf8.encode(ad) }, key, ct));
  } catch { return null; }
}
