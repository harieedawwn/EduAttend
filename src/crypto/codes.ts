// Invite / activation / recovery codes made on the device, so the server only ever gets their hash
// (spec v2 §3). Same alphabet and normalisation as worker/src/crypto.ts.
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function randomChars(n: number): string {
  let s = '';
  for (const x of crypto.getRandomValues(new Uint8Array(n))) s += B32[x & 31];
  return s;
}

/** Uppercase, strip dashes/spaces, I,L→1, O→0, drop U. */
export const normalizeCode = (s: string) =>
  s.slice(0, 40).toUpperCase().replace(/[-\s]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0').replace(/U/g, '');

export const formatCode = (c: string) => c.match(/.{1,4}/g)!.join('-');

export async function hashCode(code: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalizeCode(code)));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** A fresh code in display form plus the hash the server stores. */
export async function newCode(len: number): Promise<{ code: string; hash: string }> {
  const code = formatCode(randomChars(len));
  return { code, hash: await hashCode(code) };
}
