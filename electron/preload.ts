// The only bridge between the page and the OS (contextIsolation + sandbox on, nodeIntegration off).
import { contextBridge, ipcRenderer } from 'electron';

const version = process.argv.find((a) => a.startsWith('--app-version='))?.slice('--app-version='.length) ?? '';

contextBridge.exposeInMainWorld('eduattend', {
  version,
  saveFile: (name: string, data: ArrayBuffer): Promise<boolean> => ipcRenderer.invoke('eduattend:saveFile', name, data),
  openExternal: (url: string) => ipcRenderer.send('eduattend:openExternal', url),
  setTheme: (theme: 'light' | 'dark', bg?: string) => ipcRenderer.send('eduattend:theme', theme, bg),
  checkForUpdates: (): Promise<'none' | 'ready' | 'error'> => ipcRenderer.invoke('eduattend:checkUpdate'),
  restartToUpdate: () => ipcRenderer.send('eduattend:restart'),
  onUpdateReady: (cb: (version: string) => void) => {
    const h = (_e: unknown, v: string) => cb(v);
    ipcRenderer.on('eduattend:update-ready', h);
    return () => ipcRenderer.removeListener('eduattend:update-ready', h);
  },
});
