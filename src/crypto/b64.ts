// base64url without padding, for ciphertext on the wire (spec v2 §3).
export function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

/** Bytes backed by a plain ArrayBuffer (what WebCrypto accepts). */
export type Bytes = Uint8Array<ArrayBuffer>;
export const utf8 = new TextEncoder();
export const fromUtf8 = new TextDecoder();

/** iv (12 bytes) | ciphertext, as one string. */
export const pack = (iv: Uint8Array, ct: ArrayBuffer) => {
  const out = new Uint8Array(12 + ct.byteLength);
  out.set(iv, 0); out.set(new Uint8Array(ct), 12);
  return b64url(out);
};
export const unpack = (s: string) => { const b = fromB64url(s); return { iv: b.slice(0, 12), ct: b.slice(12) }; };
