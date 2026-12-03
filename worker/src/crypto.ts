// Crockford base32 without I, L, O, U: 32 symbols, so a random byte & 31 is unbiased.
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const enc = new TextEncoder();

export function randomChars(n: number): string {
  const b = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const x of b) s += B32[x & 31];
  return s;
}

export const newId = () => randomChars(10);
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9A-HJKMNP-TV-Z]{10}$/.test(v);

export function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const newToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

async function sha256(s: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
}

export async function sha256Hex(s: string): Promise<string> {
  return [...await sha256(s)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Uppercase, strip dashes/spaces, I,L→1, O→0, drop U. */
export function normalizeCode(s: string): string {
  return s.slice(0, 40).toUpperCase().replace(/[-\s]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0').replace(/U/g, '');
}

export const hashCode = (s: string) => sha256Hex(normalizeCode(s));
export const formatCode = (c: string) => c.match(/.{1,4}/g)!.join('-');

/** Fresh code: returns the display form and the hash to store. */
export async function makeCode(len: number): Promise<{ code: string; hash: string }> {
  const raw = randomChars(len);
  return { code: formatCode(raw), hash: await sha256Hex(raw) };
}

/** RFC 7638-style thumbprint of an EC P-256 public JWK (qr.md §1). */
export async function jwkThumbprint(jwk: { crv: string; kty: string; x: string; y: string }): Promise<string> {
  const canon = JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });
  return b64url(await sha256(canon));
}
