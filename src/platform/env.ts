// Platform detection (platforms.md). Native adapters arrive in P03.
type Win = Window & { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string }; eduattend?: unknown };
const w = () => window as Win;

export const isNative = () => !!w().Capacitor?.isNativePlatform?.();
export const isAndroid = () => isNative() && w().Capacitor?.getPlatform?.() === 'android';
export const isElectron = () => !!w().eduattend || /Electron\//.test(navigator.userAgent);
export const isWebAndroid = () => /Android/i.test(navigator.userAgent);
