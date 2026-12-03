export interface UpdateInfo { version: string; notes: string[] }
export type CheckResult = 'none' | 'ready' | 'native-needed' | 'error';

/** One interface for web / Android / Electron (platforms.md §4). */
export interface Updater {
  /** Look for an update; downloads in the background. 'ready' = will be used at next restart. */
  check(): Promise<CheckResult>;
  /** Called once an update is downloaded and waiting. Returns an unsubscribe fn. */
  onReady(cb: (info: UpdateInfo | null) => void): () => void;
  /** Use the waiting update now (reload / restart). Safe to call when none is waiting. */
  apply(): Promise<void>;
}
