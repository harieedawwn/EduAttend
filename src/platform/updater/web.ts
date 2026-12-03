// Web / PWA: service worker, applied silently (platforms.md §4). Never registered on native or Electron.
import type { CheckResult, UpdateInfo, Updater } from './types';

export function webUpdater(): Updater {
  const subs = new Set<(i: UpdateInfo | null) => void>();
  let ready = false;
  let updateSW: ((reload?: boolean) => Promise<void>) | undefined;
  let reg: ServiceWorkerRegistration | undefined;
  let started: Promise<void> | undefined;

  const init = () => (started ??= (async () => {
    if (!('serviceWorker' in navigator)) return;
    const { registerSW } = await import('virtual:pwa-register');
    updateSW = registerSW({
      immediate: true,
      onNeedRefresh() { ready = true; subs.forEach((cb) => cb(null)); },
      onRegisteredSW(_url, r) { reg = r; },
    });
  })().catch(() => { /* SW unavailable (private mode, http): app still works */ }));

  return {
    async check(): Promise<CheckResult> {
      await init();
      try { await reg?.update(); } catch { return 'error'; }
      return ready ? 'ready' : 'none';
    },
    onReady(cb) { subs.add(cb); if (ready) cb(null); return () => { subs.delete(cb); }; },
    async apply() { if (ready) await updateSW?.(true); },
  };
}
