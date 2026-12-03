// Keep the screen on while the card is visible (Wake Lock API where it exists; the lock is released when the tab hides).
type Sentinel = { release(): Promise<void> };
type WakeNav = Navigator & { wakeLock?: { request(t: 'screen'): Promise<Sentinel> } };

export const NativeWake = {
  /** Returns the cleanup function. */
  keepAwake(): () => void {
    let lock: Sentinel | undefined;
    let off = false;
    const ask = () => { if (!off && !document.hidden) void (navigator as WakeNav).wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => undefined); };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => { off = true; document.removeEventListener('visibilitychange', ask); void lock?.release().catch(() => undefined); };
  },
};
