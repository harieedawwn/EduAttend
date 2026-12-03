import { describe, it, expect, vi } from 'vitest';

describe('hideNativeSplash', () => {
  it('calls SplashScreen.hide on native', async () => {
    const hide = vi.fn().mockResolvedValue(undefined);
    vi.doMock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
    vi.doMock('@capacitor/splash-screen', () => ({ SplashScreen: { hide } })); // slop-ok: package name
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => { cb(); return 0; });
    const { hideNativeSplash } = await import('./nativeSplash');
    hideNativeSplash();
    await vi.waitFor(() => expect(hide).toHaveBeenCalled());
  });
});
