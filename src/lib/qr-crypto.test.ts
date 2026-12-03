import { describe, expect, it } from 'vitest';
import { cardPayload, clearKeyCache, exportPub, generateKeyPair, newCardToken, parsePayload, phonePayload, thumbprint, verifyPayload, windowOf } from './qr-crypto';
import type { Student } from '../types/attendance';

const CLASS = 'CLASS00001', SID = 'STUD000001';
const T0 = 1_800_000_000_000;

async function setup() {
  const pair = await generateKeyPair();
  const pub = await exportPub(pair.publicKey);
  const st: Student = { id: SID, classId: CLASS, name: 'Nguyễn Phạm Hoàng Bảo Ngọc', group: 1, order: 0, seat: null, archived: false, hlc: '', devicePub: pub, deviceJkt: await thumbprint(pub), cardToken: 'ABCDEFGHIJKL' };
  return { pair, st, map: new Map([[SID, st]]) };
}

describe('qr-crypto', () => {
  it('sign → verify round trip, source scan', async () => {
    const { pair, map } = await setup();
    const raw = await phonePayload(pair.privateKey, CLASS, SID, T0);
    expect(raw).toMatch(/^EA1\.CLASS00001\.STUD000001\.[0-9a-z]+\.[A-Za-z0-9_-]{86}$/);
    expect(await verifyPayload(raw, CLASS, map, T0 + 3000)).toEqual({ ok: true, studentId: SID, source: 'scan' });
  });
  it('accepts window ±2, rejects ±3', async () => {
    const { pair, map } = await setup();
    const raw = await phonePayload(pair.privateKey, CLASS, SID, T0);
    for (const k of [-2, 2]) expect((await verifyPayload(raw, CLASS, map, T0 + k * 15_000)).ok).toBe(true);
    for (const k of [-3, 3]) expect(await verifyPayload(raw, CLASS, map, T0 + k * 15_000)).toEqual({ ok: false, reason: 'expired' });
  });
  it('rejects a tampered studentId or window', async () => {
    const { pair, st } = await setup();
    const other = { ...st, id: 'STUD000002' };
    const map = new Map([[SID, st], [other.id, other]]);
    const raw = await phonePayload(pair.privateKey, CLASS, SID, T0);
    const swapped = raw.replace(SID, other.id);
    expect(await verifyPayload(swapped, CLASS, map, T0)).toEqual({ ok: false, reason: 'badsig' });
    const p = raw.split('.'); p[3] = (windowOf(T0) + 1).toString(36);
    expect(await verifyPayload(p.join('.'), CLASS, map, T0)).toEqual({ ok: false, reason: 'badsig' });
  });
  it('rejects another key, another class, unknown student, garbage', async () => {
    const { st, map } = await setup();
    const evil = await generateKeyPair();
    expect((await verifyPayload(await phonePayload(evil.privateKey, CLASS, SID, T0), CLASS, map, T0)).ok).toBe(false);
    const { pair } = await setup();
    expect(await verifyPayload(await phonePayload(pair.privateKey, 'CLASS00002', SID, T0), CLASS, map, T0)).toEqual({ ok: false, reason: 'class' });
    expect(await verifyPayload(await phonePayload(pair.privateKey, CLASS, 'NOBODY0000', T0), CLASS, map, T0)).toEqual({ ok: false, reason: 'unknown' });
    expect(await verifyPayload('https://example.com', CLASS, map, T0)).toEqual({ ok: false, reason: 'format' });
    expect(await verifyPayload('EA1.a.b', CLASS, new Map([[st.id, st]]), T0)).toEqual({ ok: false, reason: 'format' });
  });
  it('re-activated key replaces the old one (cache keyed by jkt)', async () => {
    clearKeyCache();
    const a = await setup();
    const raw = await phonePayload(a.pair.privateKey, CLASS, SID, T0);
    expect((await verifyPayload(raw, CLASS, a.map, T0)).ok).toBe(true);
    const b = await setup();
    expect((await verifyPayload(raw, CLASS, b.map, T0)).ok).toBe(false);
  });
  it('jkt is stable for the same key and differs between keys', async () => {
    const { pair } = await setup();
    const pub = await exportPub(pair.publicKey);
    expect(await thumbprint(pub)).toBe(await thumbprint({ ...pub }));
    expect(await thumbprint(pub)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await thumbprint(await exportPub((await generateKeyPair()).publicKey))).not.toBe(await thumbprint(pub));
  });
  it('private key is not extractable', async () => {
    const { pair } = await setup();
    await expect(crypto.subtle.exportKey('jwk', pair.privateKey)).rejects.toThrow();
  });
  it('printed card: token must match', async () => {
    const { st, map } = await setup();
    expect(await verifyPayload(cardPayload(CLASS, SID, st.cardToken!), CLASS, map, T0)).toEqual({ ok: true, studentId: SID, source: 'card' });
    expect(await verifyPayload(cardPayload(CLASS, SID, 'ZZZZZZZZZZZZ'), CLASS, map, T0)).toEqual({ ok: false, reason: 'card' });
    expect(await verifyPayload(cardPayload(CLASS, SID, 'x'), CLASS, new Map([[SID, { ...st, cardToken: undefined }]]), T0)).toEqual({ ok: false, reason: 'card' });
  });
  it('card tokens: 12 base32 chars, no repeats', () => {
    const t = new Set(Array.from({ length: 50 }, newCardToken));
    expect(t.size).toBe(50);
    for (const x of t) expect(x).toMatch(/^[A-Z2-7]{12}$/);
    expect(parsePayload(cardPayload(CLASS, SID, 'ABCDEFGHIJKL'))?.kind).toBe('card');
  });
});
