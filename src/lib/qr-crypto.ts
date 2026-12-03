// QR attendance crypto (docs/spec/qr.md): student ECDSA P-256 key, rotating signed payload, offline verification.
// Pure functions + WebCrypto only, so it runs the same in the browser, Android WebView, Electron and tests.
import type { Student } from '../types/attendance';

export const WINDOW_S = 15;
export const SKEW_WINDOWS = 2; // ±30 s for clock skew

const enc = new TextEncoder();

export function b64u(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromB64u(s: string): Uint8Array {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export const windowOf = (ms: number) => Math.floor(ms / 1000 / WINDOW_S);
/** Milliseconds until the current window ends. */
export const msToNextWindow = (ms: number) => (windowOf(ms) + 1) * WINDOW_S * 1000 - ms;

export interface PubKey { crv: string; kty: string; x: string; y: string }

export const generateKeyPair = () =>
  crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']) as Promise<CryptoKeyPair>;

/** Public key as the canonical 4-field JWK the server stores. */
export async function exportPub(k: CryptoKey): Promise<PubKey> {
  const { crv, kty, x, y } = await crypto.subtle.exportKey('jwk', k);
  return { crv: crv!, kty: kty!, x: x!, y: y! };
}

/** base64url(SHA-256 of {"crv","kty","x","y"} JSON, keys in that order) — the same string the Worker computes. */
export async function thumbprint(p: PubKey): Promise<string> {
  const canon = JSON.stringify({ crv: p.crv, kty: p.kty, x: p.x, y: p.y });
  return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(canon))));
}

const signed = (classId: string, studentId: string, w: number) => `EA1|${classId}|${studentId}|${w}`;

/** `EA1.classId.studentId.w36.sig` for the window containing `nowMs`. */
export async function phonePayload(priv: CryptoKey, classId: string, studentId: string, nowMs: number): Promise<string> {
  const w = windowOf(nowMs);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, enc.encode(signed(classId, studentId, w))));
  return `EA1.${classId}.${studentId}.${w.toString(36)}.${b64u(sig)}`;
}

export const cardPayload = (classId: string, studentId: string, token: string) => `EA1C.${classId}.${studentId}.${token}`;

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** 12 random base32 chars (60 bits). */
export function newCardToken(): string {
  const r = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(r, (b) => B32[b & 31]).join('');
}

export type Parsed =
  | { kind: 'phone'; classId: string; studentId: string; w: number; sig: string }
  | { kind: 'card'; classId: string; studentId: string; token: string };

export function parsePayload(raw: string): Parsed | null {
  const p = raw.trim().split('.');
  if (p[0] === 'EA1' && p.length === 5) {
    const w = parseInt(p[3]!, 36);
    if (!p[1] || !p[2] || !Number.isFinite(w) || !p[4]) return null;
    return { kind: 'phone', classId: p[1], studentId: p[2], w, sig: p[4] };
  }
  if (p[0] === 'EA1C' && p.length === 4 && p[1] && p[2] && p[3]) return { kind: 'card', classId: p[1], studentId: p[2], token: p[3] };
  return null;
}

export type Fail = 'format' | 'class' | 'unknown' | 'expired' | 'badsig' | 'card';
export type Verdict = { ok: true; studentId: string; source: 'scan' | 'card' } | { ok: false; reason: Fail };

/** Imported public keys are cached per student + key, not re-imported on every frame. */
const keyCache = new Map<string, Promise<CryptoKey>>();
const importKey = (s: Student) => {
  const k = `${s.id}:${s.deviceJkt ?? ''}`;
  let p = keyCache.get(k);
  if (!p) {
    p = crypto.subtle.importKey('jwk', s.devicePub!, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    p.catch(() => keyCache.delete(k));
    keyCache.set(k, p);
  }
  return p;
};
export const clearKeyCache = () => keyCache.clear();

/** Everything the scanner can check without a network (qr.md §4). */
export async function verifyPayload(raw: string, classId: string, students: Map<string, Student>, nowMs: number): Promise<Verdict> {
  const p = parsePayload(raw);
  if (!p) return { ok: false, reason: 'format' };
  if (p.classId !== classId) return { ok: false, reason: 'class' };
  const s = students.get(p.studentId);
  if (!s || s.archived) return { ok: false, reason: 'unknown' };
  if (p.kind === 'card') {
    return s.cardToken && s.cardToken === p.token ? { ok: true, studentId: s.id, source: 'card' } : { ok: false, reason: 'card' };
  }
  if (!s.devicePub) return { ok: false, reason: 'unknown' };
  if (Math.abs(p.w - windowOf(nowMs)) > SKEW_WINDOWS) return { ok: false, reason: 'expired' };
  try {
    const good = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' }, await importKey(s), fromB64u(p.sig) as BufferSource, enc.encode(signed(p.classId, p.studentId, p.w)),
    );
    return good ? { ok: true, studentId: s.id, source: 'scan' } : { ok: false, reason: 'badsig' };
  } catch {
    return { ok: false, reason: 'badsig' };
  }
}
