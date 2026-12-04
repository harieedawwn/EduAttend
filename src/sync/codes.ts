// Codes are made on this device (spec v2 §3): the server gets the hash and the class key wrapped by the
// code (invite, recovery) or the student's own name encrypted by it (activation), never the code itself.
import { db } from '../db/schema';
import { newCode } from '../crypto/codes';
import { rawClassKey } from '../crypto/store';
import { sealPayload, wrapForCode } from '../crypto/wrap';

/** Invite (8 chars) or recovery (12 chars): `{ code }` for the screen, `{ hash, wrapped }` for the server. */
export async function keyCode(classId: string, len: 8 | 12): Promise<{ code: string; hash: string; wrapped?: string }> {
  const { code, hash } = await newCode(len);
  const raw = await rawClassKey(classId);
  return { code, hash, ...(raw ? { wrapped: await wrapForCode(raw, code, classId) } : {}) };
}

export interface MadeActivation { studentId: string; code: string; hash: string; payload: string }

/** One activation code per student; PBKDF2 runs in parallel (45 codes ≈ a few seconds on a phone). */
export async function activationCodes(classId: string, studentIds: string[]): Promise<MadeActivation[]> {
  const cls = await db.classes.get(classId);
  const students = (await db.students.bulkGet(studentIds)).filter((s) => !!s);
  return Promise.all(students.map(async (s) => {
    const { code, hash } = await newCode(8);
    return { studentId: s.id, code, hash, payload: await sealPayload({ n: s.name, c: cls?.name ?? '' }, code, classId, s.id) };
  }));
}
