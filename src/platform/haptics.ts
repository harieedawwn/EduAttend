// Haptics: web = navigator.vibrate (Android browsers only); native plugin wired in P03.
import { isWebAndroid } from './env';

export type HapticKind = 'light' | 'success' | 'warning';
const PATTERN: Record<HapticKind, number | number[]> = { light: 6, success: [8, 40, 14], warning: [20, 60, 20] };
let enabled = true;

export const setHapticsEnabled = (on: boolean) => { enabled = on; };
export function haptic(kind: HapticKind = 'light') {
  if (!enabled || !isWebAndroid() || typeof navigator.vibrate !== 'function') return;
  navigator.vibrate(PATTERN[kind]);
}
