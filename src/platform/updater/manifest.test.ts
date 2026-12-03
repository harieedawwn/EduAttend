import { bundleUrl, decide, isManifest, isStale, staleBundles, type OtaManifest } from './manifest';

const m = (o: Partial<OtaManifest> = {}): OtaManifest => ({ version: '1.0.1', build: 1000, url: 'bundle-1000.zip', sha256: 'ab', nativeCode: 1, notes: [], ...o });

describe('decide', () => {
  it('same or older build → none', () => {
    expect(decide(m({ build: 1000 }), { build: 1000, nativeCode: 1 })).toBe('none');
    expect(decide(m({ build: 900 }), { build: 1000, nativeCode: 1 })).toBe('none');
  });
  it('newer build, same native code → bundle', () => {
    expect(decide(m({ build: 1001 }), { build: 1000, nativeCode: 1 })).toBe('bundle');
  });
  it('newer native code wins over newer build → native-needed', () => {
    expect(decide(m({ build: 1001, nativeCode: 2 }), { build: 1000, nativeCode: 1 })).toBe('native-needed');
  });
  it('newer native code even when the build is not newer', () => {
    expect(decide(m({ build: 1000, nativeCode: 2 }), { build: 1000, nativeCode: 1 })).toBe('native-needed');
  });
  it('an app with newer native code than the manifest is fine', () => {
    expect(decide(m({ build: 1001, nativeCode: 1 }), { build: 1000, nativeCode: 3 })).toBe('bundle');
  });
});

describe('manifest helpers', () => {
  it('isManifest rejects malformed json', () => {
    expect(isManifest(m())).toBe(true);
    expect(isManifest(null)).toBe(false);
    expect(isManifest({ version: '1' })).toBe(false);
    expect(isManifest({ ...m(), build: '1000' })).toBe(false);
  });
  it('bundleUrl resolves relative to the manifest', () => {
    expect(bundleUrl('https://x.github.io/EduAttend/ota/manifest.json', m())).toBe('https://x.github.io/EduAttend/ota/bundle-1000.zip');
  });
  it('isStale: > 30 min', () => {
    expect(isStale(0, 29 * 60_000)).toBe(false);
    expect(isStale(0, 31 * 60_000)).toBe(true);
  });
  it('staleBundles keeps current + previous, drops builtin never', () => {
    const list = [{ id: 'builtin', version: 'builtin' }, { id: 'a', version: '10' }, { id: 'b', version: '20' }, { id: 'c', version: '30' }, { id: 'd', version: '40' }];
    expect(staleBundles(list, 'd').sort()).toEqual(['a', 'b']); // keep d (current) and c (previous)
    expect(staleBundles(list.slice(0, 3), 'b')).toEqual([]);
  });
});
