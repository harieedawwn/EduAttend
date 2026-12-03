// Windows: electron-updater runs in the main process (downloads in the background, installs on quit).
import type { CheckResult, UpdateInfo, Updater } from './types';

export interface EduattendApi {
  version: string;
  onUpdateReady(cb: (version: string) => void): () => void;
  restartToUpdate(): void;
  checkForUpdates(): Promise<'none' | 'ready' | 'error'>;
}
const api = () => (window as unknown as { eduattend?: EduattendApi }).eduattend;

export function electronUpdater(): Updater {
  const subs = new Set<(i: UpdateInfo | null) => void>();
  let info: UpdateInfo | undefined;
  api()?.onUpdateReady((version) => { info = { version, notes: [] }; subs.forEach((cb) => cb(info!)); });
  return {
    async check(): Promise<CheckResult> { return (await api()?.checkForUpdates?.()) ?? 'none'; },
    onReady(cb) { subs.add(cb); if (info) cb(info); return () => { subs.delete(cb); }; },
    async apply() { api()?.restartToUpdate(); },
  };
}
