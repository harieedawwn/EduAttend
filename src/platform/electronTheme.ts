// Electron: tell the main process the resolved theme so the next launch paints the right background before the page loads.
import { isElectron } from './env';

export function syncElectronTheme() {
  const api = (window as unknown as { eduattend?: { setTheme?: (t: 'light' | 'dark') => void } }).eduattend;
  if (!isElectron() || !api?.setTheme) return;
  const send = () => api.setTheme!(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  send();
  new MutationObserver(send).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
