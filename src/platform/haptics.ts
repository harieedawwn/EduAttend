// Haptics: native = @capacitor/haptics; web = navigator.vibrate (Android browsers only); desktop = none.
import { isNative, isWebAndroid } from './env';

export type HapticKind = 'light' | 'success' | 'warning';
const PATTERN: Record<HapticKind, number | number[]> = { light: 6, success: [8, 40, 14], warning: [20, 60, 20] };
let enabled = true;

export const setHapticsEnabled = (on: boolean) => { enabled = on; };

async function native(kind: HapticKind) {
  const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
  if (kind === 'light') await Haptics.impact({ style: ImpactStyle.Light });
  else await Haptics.notification({ type: kind === 'success' ? NotificationType.Success : NotificationType.Warning });
}

export function haptic(kind: HapticKind = 'light') {
  if (!enabled) return;
  if (isNative()) { void native(kind).catch(() => { /* no vibrator: ignore */ }); return; }
  if (!isWebAndroid() || typeof navigator.vibrate !== 'function') return;
  navigator.vibrate(PATTERN[kind]);
}
