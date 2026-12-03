// saveFile(name, blob, mime) — one call, four behaviours (platforms.md §5).
import { isElectron, isNative } from './env';

export type SaveTarget = 'electron' | 'android' | 'inapp' | 'web';
export interface SaveEnv { electron: boolean; native: boolean; ua: string }

export const IN_APP_UA = /Zalo|FBAN|FBAV/i;

export function pickSaveTarget(e: SaveEnv): SaveTarget {
  if (e.electron) return 'electron';
  if (e.native) return 'android';
  if (IN_APP_UA.test(e.ua)) return 'inapp';
  return 'web';
}

export type SaveResult = 'saved' | 'shared' | 'open-in-browser';

const toBase64 = (buf: ArrayBuffer): string => {
  let s = '';
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};

type ElectronApi = { saveFile?: (name: string, data: ArrayBuffer) => Promise<boolean> };

export async function saveFile(name: string, blob: Blob, mime = blob.type): Promise<SaveResult> {
  const target = pickSaveTarget({ electron: isElectron(), native: isNative(), ua: navigator.userAgent });
  if (target === 'electron') {
    const api = (window as unknown as { eduattend?: ElectronApi }).eduattend;
    await api?.saveFile?.(name, await blob.arrayBuffer());
    return 'saved';
  }
  if (target === 'android') {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const { uri } = await Filesystem.writeFile({ path: name, data: toBase64(await blob.arrayBuffer()), directory: Directory.Cache });
    await Share.share({ files: [uri], title: name });
    return 'shared';
  }
  if (target === 'inapp') return 'open-in-browser';
  const url = URL.createObjectURL(new Blob([blob], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}
