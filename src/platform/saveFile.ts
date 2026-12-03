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

/** 'cancelled' = the user backed out of the save dialog / share sheet: nothing was written. */
export type SaveResult = 'saved' | 'shared' | 'open-in-browser' | 'cancelled';

const toBase64 = (buf: ArrayBuffer): string => {
  let s = '';
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};

/** A dismissed share sheet rejects on some Android versions: that is a cancel, anything else is a real error. */
const shareFailed = (e: unknown): SaveResult => {
  if (/cancel/i.test(e instanceof Error ? e.message : String(e))) return 'cancelled';
  throw e;
};

type ElectronApi = { saveFile?: (name: string, data: ArrayBuffer) => Promise<boolean> };

export async function saveFile(name: string, blob: Blob, mime = blob.type): Promise<SaveResult> {
  const target = pickSaveTarget({ electron: isElectron(), native: isNative(), ua: navigator.userAgent });
  if (target === 'electron') {
    const api = (window as unknown as { eduattend?: ElectronApi }).eduattend;
    const ok = await api?.saveFile?.(name, await blob.arrayBuffer());
    return ok === false ? 'cancelled' : 'saved';
  }
  if (target === 'android') {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const { uri } = await Filesystem.writeFile({ path: name, data: toBase64(await blob.arrayBuffer()), directory: Directory.Cache });
    try { await Share.share({ files: [uri], title: name }); } catch (e) { return shareFailed(e); }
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

export interface NamedBlob { name: string; blob: Blob }

/** Several files, ONE hand-off (bugs-1.0 #9): Android = one share sheet with every file; web / Electron = one .zip. */
export async function saveFiles(files: NamedBlob[], zipName: string): Promise<SaveResult> {
  if (files.length === 1) return saveFile(files[0]!.name, files[0]!.blob);
  const target = pickSaveTarget({ electron: isElectron(), native: isNative(), ua: navigator.userAgent });
  if (target === 'inapp') return 'open-in-browser';
  if (target === 'android') {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const uris: string[] = [];
    for (const f of files) uris.push((await Filesystem.writeFile({ path: f.name, data: toBase64(await f.blob.arrayBuffer()), directory: Directory.Cache })).uri);
    try { await Share.share({ files: uris, title: zipName }); } catch (e) { return shareFailed(e); }
    return 'shared';
  }
  const { zipSync } = await import('fflate');
  const entries: Record<string, Uint8Array> = {};
  for (const f of files) entries[f.name] = new Uint8Array(await f.blob.arrayBuffer());
  return saveFile(zipName, new Blob([zipSync(entries, { level: 0 }) as BlobPart], { type: 'application/zip' }), 'application/zip');
}
