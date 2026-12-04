// Codes are made on this device (spec v2 §3): the server gets the hash and the class key wrapped by the
// code (invite, recovery), never the code itself.
import { newCode } from '../crypto/codes';
import { rawClassKey } from '../crypto/store';
import { wrapForCode } from '../crypto/wrap';

/** Invite (8 chars) or recovery (12 chars): `{ code }` for the screen, `{ hash, wrapped }` for the server. */
export async function keyCode(classId: string, len: 8 | 12): Promise<{ code: string; hash: string; wrapped?: string }> {
  const { code, hash } = await newCode(len);
  const raw = await rawClassKey(classId);
  return { code, hash, ...(raw ? { wrapped: await wrapForCode(raw, code, classId) } : {}) };
}
