// Delivering the class key K without longer codes (spec v2 §3).
// - code wrap: K encrypted with PBKDF2-SHA256(code, salt = classId, 600 000) → `w1:`; the server keeps it next to the code hash.
// - activation payload: the student's own name, encrypted the same way → `p1:` (a student never gets K).
// - member wrap: for devices that joined before the class was encrypted, K goes to the member's ECDH P-256
//   public key (the owner device answers a key request) → `{ epk, data }`.
import { fromUtf8, pack, unpack, utf8, type Bytes } from './b64';
import { normalizeCode } from './codes';

let iterations = 600_000;
/** Tests only: PBKDF2 at 600k is ~0.5 s per call. */
export const setKdfIterations = (n: number) => { iterations = n; };

const gcm = (iv: Uint8Array, ad: string) => ({ name: 'AES-GCM', iv, additionalData: utf8.encode(ad) });

/** A fresh class key as raw bytes (the caller stores it non-extractable, see store.ts). */
export const newRawKey = () => crypto.getRandomValues(new Uint8Array(32));

export const importClassKey = (raw: Bytes) =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

async function codeKey(code: string, classId: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', utf8.encode(normalizeCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: utf8.encode(classId), iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function sealWith(key: CryptoKey, ad: string, data: Bytes): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return pack(iv, await crypto.subtle.encrypt(gcm(iv, ad), key, data));
}
async function openWith(key: CryptoKey, ad: string, s: string): Promise<Bytes> {
  const { iv, ct } = unpack(s);
  return new Uint8Array(await crypto.subtle.decrypt(gcm(iv, ad), key, ct));
}

export async function wrapForCode(raw: Bytes, code: string, classId: string): Promise<string> {
  return 'w1:' + await sealWith(await codeKey(code, classId), `${classId}|key`, raw);
}

/** Throws when the code or class does not match. */
export async function unwrapWithCode(wrapped: string, code: string, classId: string): Promise<Bytes> {
  if (!wrapped.startsWith('w1:')) throw new Error('bad_wrap');
  return openWith(await codeKey(code, classId), `${classId}|key`, wrapped.slice(3));
}

export interface StudentPayload { n: string; c: string } // own name, class name

export async function sealPayload(p: StudentPayload, code: string, classId: string, studentId: string): Promise<string> {
  return 'p1:' + await sealWith(await codeKey(code, classId), `${classId}|codes|${studentId}|payload`, new Uint8Array(utf8.encode(JSON.stringify(p))));
}

export async function openPayload(s: string, code: string, classId: string, studentId: string): Promise<StudentPayload | null> {
  if (!s.startsWith('p1:')) return null;
  try { return JSON.parse(fromUtf8.decode(await openWith(await codeKey(code, classId), `${classId}|codes|${studentId}|payload`, s.slice(3)))) as StudentPayload; } catch { return null; }
}

const ECDH = { name: 'ECDH', namedCurve: 'P-256' } as const;

/** Key request pair: private part non-extractable, kept in IndexedDB until the answer arrives. */
export const newRequestPair = () => crypto.subtle.generateKey(ECDH, false, ['deriveKey']) as Promise<CryptoKeyPair>;
export const exportPublic = async (k: CryptoKey) => (await crypto.subtle.exportKey('jwk', k)) as JsonWebKey;

const shared = (priv: CryptoKey, pub: CryptoKey) =>
  // cast: the DOM and Workers typings name the `public` member differently
  crypto.subtle.deriveKey({ name: 'ECDH', public: pub } as unknown as Parameters<SubtleCrypto['deriveKey']>[0], priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const importPublic = (jwk: JsonWebKey) => crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, ECDH, false, []);

export interface KeyAnswer { epk: JsonWebKey; data: string }

/** Owner device: K for one member's request (ephemeral ECDH, AAD binds class + member). */
export async function answerRequest(raw: Bytes, classId: string, memberId: string, pub: JsonWebKey): Promise<KeyAnswer> {
  const eph = await crypto.subtle.generateKey(ECDH, true, ['deriveKey']) as CryptoKeyPair;
  const key = await shared(eph.privateKey, await importPublic(pub));
  const epk = await exportPublic(eph.publicKey);
  return { epk: { kty: epk.kty, crv: epk.crv, x: epk.x, y: epk.y }, data: await sealWith(key, `${classId}|members|${memberId}|key`, raw) };
}

export async function openAnswer(priv: CryptoKey, classId: string, memberId: string, a: KeyAnswer): Promise<Bytes> {
  return openWith(await shared(priv, await importPublic(a.epk)), `${classId}|members|${memberId}|key`, a.data);
}
