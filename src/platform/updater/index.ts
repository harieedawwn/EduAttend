// Smart updates (platforms.md §4): check at start, on return to foreground (> 30 min), every 2 h while open.
// Never interrupts a teacher: updates are applied when the app is hidden or at the next cold start.
import { create } from 'zustand';
import { isElectron, isNative } from '../env';
import { androidUpdater, fetchManifest, notifyAppReady } from './android';
import { electronUpdater } from './electron';
import { CHECK_EVERY_MS, isStale } from './manifest';
import type { CheckResult, UpdateInfo, Updater } from './types';
import { webUpdater } from './web';


interface UpdateState {
  ready: UpdateInfo | null | false;      // false = nothing waiting; null = waiting, notes unknown
  nativeNeeded: boolean;
  checking: boolean;
  notes: { version: string; notes: string[] } | null; // "Có gì mới" sheet content
  setNotes: (n: UpdateState['notes']) => void;
}
export const useUpdate = create<UpdateState>((set) => ({
  ready: false, nativeNeeded: false, checking: false, notes: null, setNotes: (notes) => set({ notes }),
}));

export const makeUpdater = (): Updater => (isElectron() ? electronUpdater() : isNative() ? androidUpdater() : webUpdater());

let updater: Updater | undefined;
let lastCheck = 0;
const BUILD_KEY = 'ea.build';

export async function checkNow(): Promise<CheckResult> {
  if (!updater) return 'none';
  useUpdate.setState({ checking: true });
  try {
    const r = await updater.check();
    lastCheck = Date.now();
    if (r === 'native-needed') useUpdate.setState({ nativeNeeded: true });
    return r;
  } finally { useUpdate.setState({ checking: false }); }
}

/** After an update was applied, tell the user once (the caller shows the toast). */
export async function consumeUpdated(): Promise<{ version: string; notes: string[] } | null> {
  let prev = 0;
  try { prev = Number(localStorage.getItem(BUILD_KEY)) || 0; localStorage.setItem(BUILD_KEY, String(__BUILD__)); } catch { /* storage blocked */ }
  if (!prev || prev >= __BUILD__) return null;
  const m = isNative() ? await fetchManifest() : null;
  return { version: __APP_VERSION__, notes: m && m.version === __APP_VERSION__ ? m.notes : [] };
}

/** Start the schedule once, after the first paint. */
export function startUpdates() {
  if (updater) return;
  updater = makeUpdater();
  if (isNative()) void notifyAppReady(); // first thing at boot: rollback protection
  updater.onReady((info) => useUpdate.setState({ ready: info }));
  void checkNow();
  setInterval(() => void checkNow(), CHECK_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (isStale(lastCheck, Date.now())) void checkNow(); }
    else if (useUpdate.getState().ready !== false && !isElectron()) void updater?.apply(); // hidden → safe moment
  });
}

export const applyNow = () => updater?.apply() ?? Promise.resolve();
