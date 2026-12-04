// User preferences, stored in `meta` (key `prefs`), mirrored in a zustand store for the UI.
import { create } from 'zustand';
import { getMeta, setMeta } from '../db/schema';
import { sound } from '../sound/sound';
import { setHapticsEnabled } from '../platform/haptics';

import { syncChrome } from './chrome';

export type ThemePref = 'system' | 'light' | 'dark';
export type Palette = 'muc' | 'son' | 'trang';
export const PALETTES: Palette[] = ['muc', 'son', 'trang'];
export interface Prefs { sound: boolean; vibrate: boolean; theme: ThemePref; palette: Palette; big: boolean }
export const DEFAULT_PREFS: Prefs = { sound: true, vibrate: true, theme: 'system', palette: 'son', big: false };
/** Mirrored to localStorage so index.html can apply it before first paint (prefs themselves live in IndexedDB). */
export const BIG_KEY = 'ea-big';

interface Store extends Prefs { loaded: boolean; load: () => Promise<void>; set: (p: Partial<Prefs>) => Promise<void> }

function apply(p: Prefs) {
  sound.setMuted(!p.sound);
  setHapticsEnabled(p.vibrate);
  applyLook(p.theme, p.palette);
  document.documentElement.dataset.big = p.big ? '1' : '0';
  try { localStorage.setItem(BIG_KEY, p.big ? '1' : '0'); } catch { /* private mode: first paint falls back to normal size */ }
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
    const { sound: s, vibrate, theme, palette, big } = { ...get(), ...patch };
    const p = { sound: s, vibrate, theme, palette, big };
    set(p);
    apply(p);
    await setMeta('prefs', p);
  },
}));

// ---- look: data-palette + data-theme on <html>; theme follows the system when pref = system ----
const mq = () => matchMedia('(prefers-color-scheme: dark)');
let listening = false;

export function resolveTheme(pref: ThemePref): 'light' | 'dark' {
  return pref === 'system' ? (mq().matches ? 'dark' : 'light') : pref;
}

export function applyLook(pref: ThemePref, palette: Palette = DEFAULT_PREFS.palette) {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(pref);
  root.dataset.palette = PALETTES.includes(palette) ? palette : DEFAULT_PREFS.palette;
  syncChrome();
  if (!listening) {
    listening = true;
    mq().addEventListener('change', () => { const st = usePrefs.getState(); if (st.theme === 'system') applyLook('system', st.palette); });
  }
}
