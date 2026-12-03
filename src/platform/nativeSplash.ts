// Android keeps its system splash up until JS says so (capacitor.config: launchAutoHide false), so the web splash
// can take over without a flash. Call this as soon as the web splash overlay (or the app) is in the DOM.
// Safety net: try again after 2.5 s in case the first call raced the plugin bridge.
import { Capacitor } from '@capacitor/core';

export function hideNativeSplash(): void {
  if (!Capacitor.isNativePlatform()) return;
  const hide = () => import('@capacitor/splash-screen').then(({ SplashScreen }) => SplashScreen.hide({ fadeOutDuration: 0 })).catch(() => {}); // slop-ok: "splash-screen" is a package name, not a CSS class
  requestAnimationFrame(() => { void hide(); });
  setTimeout(() => { void hide(); }, 2500);
}
