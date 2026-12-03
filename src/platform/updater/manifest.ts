// OTA manifest (platforms.md §2) and the decisions taken from it (§4). Pure — unit tested.
export interface OtaManifest {
  version: string; build: number; url: string; sha256: string; nativeCode: number; notes: string[];
}
export interface Current { build: number; nativeCode: number }
export type OtaDecision = 'none' | 'native-needed' | 'bundle';

export function isManifest(x: unknown): x is OtaManifest {
  const m = x as Partial<OtaManifest> | null;
  return !!m && typeof m.version === 'string' && typeof m.build === 'number' && typeof m.url === 'string'
    && typeof m.sha256 === 'string' && typeof m.nativeCode === 'number' && Array.isArray(m.notes);
}

/** Native code first: a bundle built for newer plugins must not be applied to an older APK. */
export function decide(m: OtaManifest, cur: Current): OtaDecision {
  if (m.nativeCode > cur.nativeCode) return 'native-needed';
  if (m.build > cur.build) return 'bundle';
  return 'none';
}

export const CHECK_STALE_MS = 30 * 60_000;
export const CHECK_EVERY_MS = 2 * 60 * 60_000;

/** On return to foreground: check only when the last check is older than 30 min. */
export const isStale = (last: number, now: number) => now - last > CHECK_STALE_MS;

export const bundleUrl = (manifestUrl: string, m: OtaManifest) => new URL(m.url, manifestUrl).toString();

/** Bundles to delete: keep the active one and the previous one (by build, newest first). */
export function staleBundles(ids: { id: string; version: string }[], currentId: string): string[] {
  const rest = ids.filter((b) => b.id !== currentId && b.id !== 'builtin')
    .sort((a, b) => Number(b.version) - Number(a.version));
  return rest.slice(1).map((b) => b.id);
}
