// User preferences, stored in `meta` (key `prefs`), mirrored in a zustand store for the UI.
import { create } from 'zustand';
import { getMeta, setMeta } from '../db/schema';
import { sound } from '../sound/sound';
import { setHapticsEnabled } from '../platform/haptics';

export type ThemePref = 'system' | 'light' | 'dark';
export interface Prefs { sound: boolean; vibrate: boolean; theme: ThemePref }
export const DEFAULT_PREFS: Prefs = { sound: true, vibrate: true, theme: 'system' };

interface Store extends Prefs { loaded: boolean; load: () => Promise<void>; set: (p: Partial<Prefs>) => Promise<void> }

function apply(p: Prefs) {
  sound.setMuted(!p.sound);
  setHapticsEnabled(p.vibrate);
  applyTheme(p.theme);
}

export const usePrefs = create<Store>((set, get) => ({
  ...DEFAULT_PREFS,
  loaded: false,
  async load() {
    const p = { ...DEFAULT_PREFS, ...(await getMeta<Partial<Prefs>>('prefs', {})) };
    set({ ...p, loaded: true });
    apply(p);
  },
  async set(patch) {
    const { sound: s, vibrate, theme } = { ...get(), ...patch };
    const p = { sound: s, vibrate, theme };
    set(p);
    apply(p);
    await setMeta('prefs', p);
  },
}));

// ---- theme: data-theme on <html>, follows the system when pref = system ----
const mq = () => matchMedia('(prefers-color-scheme: dark)');
let listening = false;

export function resolveTheme(pref: ThemePref): 'light' | 'dark' {
  return pref === 'system' ? (mq().matches ? 'dark' : 'light') : pref;
}

export function applyTheme(pref: ThemePref) {
  const t = resolveTheme(pref);
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#14231C' : '#FDFBF4');
  if (!listening) {
    listening = true;
    mq().addEventListener('change', () => { if (usePrefs.getState().theme === 'system') applyTheme('system'); });
  }
}
