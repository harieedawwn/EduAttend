// Electron: tell the main process the resolved theme and page background so the window (and the next launch)
// paints the right colour before the page loads.
import { isElectron } from './env';

type Api = { setTheme?: (t: 'light' | 'dark', bg?: string) => void };

export function setElectronLook(theme: 'light' | 'dark', bg: string) {
  const api = (window as unknown as { eduattend?: Api }).eduattend;
  if (!isElectron() || !api?.setTheme) return;
  api.setTheme(theme, bg);
}
