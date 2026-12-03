// System chrome follows the page: <meta theme-color>, Android status-bar icons, Electron window background.
// Colours are read from the live tokens (--bg), so every palette × theme stays right without a hex table.
import { Capacitor } from '@capacitor/core';
import { setElectronLook } from '../platform/electronTheme';

/** Resolve any CSS colour (oklch, color-mix…) to #rrggbb by painting one pixel. */
export function cssColorToHex(css: string): string | null {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  g.fillStyle = '#000';
  g.fillStyle = css;
  g.fillRect(0, 0, 1, 1);
  const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
  return '#' + [r, gg, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function syncChrome(): void {
  const root = document.documentElement;
  const dark = root.dataset.theme === 'dark';
  const bg = cssColorToHex(getComputedStyle(root).getPropertyValue('--bg').trim());
  if (!bg) return;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  setElectronLook(dark ? 'dark' : 'light', bg);
  if (Capacitor.isNativePlatform()) {
    void import('@capacitor/status-bar')
      .then(({ StatusBar, Style }) => StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }))
      .catch(() => {});
  }
}
