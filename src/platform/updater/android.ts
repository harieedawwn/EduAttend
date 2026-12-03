// Android: Capgo OTA for web code; new APK only when native code changes (platforms.md §4).
import { NATIVE_CODE } from '../native-code';
import { OTA_MANIFEST } from '../urls';
import { bundleUrl, decide, isManifest, staleBundles, type OtaManifest } from './manifest';
import type { CheckResult, UpdateInfo, Updater } from './types';


const plugin = async () => (await import('@capgo/capacitor-updater')).CapacitorUpdater;

export async function fetchManifest(url = OTA_MANIFEST): Promise<OtaManifest | null> {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) return null;
    const j: unknown = await r.json();
    return isManifest(j) ? j : null;
  } catch { return null; }
}

/** Must run first at every boot: tells the plugin this bundle works, otherwise it rolls back. */
export async function notifyAppReady() {
  try { await (await plugin()).notifyAppReady(); } catch { /* plugin missing in dev */ }
}

export function androidUpdater(): Updater {
  const subs = new Set<(i: UpdateInfo | null) => void>();
  let pending: { id: string; info: UpdateInfo } | undefined;

  return {
    async check(): Promise<CheckResult> {
      const m = await fetchManifest();
      if (!m) return 'error';
      const d = decide(m, { build: __BUILD__, nativeCode: NATIVE_CODE });
      if (d === 'native-needed') return 'native-needed';
      if (d === 'none' || pending) return pending ? 'ready' : 'none';
      try {
        const u = await plugin();
        const b = await u.download({ url: bundleUrl(OTA_MANIFEST, m), version: String(m.build), checksum: m.sha256 });
        await u.next({ id: b.id }); // applies on next background / kill
        pending = { id: b.id, info: { version: m.version, notes: m.notes } };
        const { bundles } = await u.list();
        const cur = await u.current();
        for (const id of staleBundles(bundles, cur.bundle.id)) if (id !== b.id) await u.delete({ id }).catch(() => { /* ignore */ });
        subs.forEach((cb) => cb(pending!.info));
        return 'ready';
      } catch { return 'error'; }
    },
    onReady(cb) { subs.add(cb); if (pending) cb(pending.info); return () => { subs.delete(cb); }; },
    async apply() { if (pending) await (await plugin()).set({ id: pending.id }); },
  };
}
