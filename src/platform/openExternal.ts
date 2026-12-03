import { isElectron, isNative } from './env';

/** Open a link in the system browser. Never navigates the app window away. */
export async function openExternal(url: string): Promise<void> {
  if (isNative()) {
    const { Browser } = await import('@capacitor/browser');
    await Browser.open({ url });
  } else if (isElectron()) {
    (window as unknown as { eduattend?: { openExternal?: (u: string) => void } }).eduattend?.openExternal?.(url);
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
