// Electron shell (platforms.md §6). The renderer is the same dist/ build, served from app://eduattend.
import { app, BrowserWindow, dialog, ipcMain, protocol, session, shell } from 'electron';
import { autoUpdater } from 'electron-updater';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ORIGIN = 'app://eduattend';
const ROOT = path.join(app.getAppPath(), 'dist');
const BG = { light: '#FAF6F1', dark: '#251F1C' } as const; // tokens --bg of the default palette (son), light / dark
const HEX = /^#[0-9a-f]{6}$/i;
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.webm': 'video/webm', '.map': 'application/json',
};

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

// ---- window state (size, position, theme background) in userData/window.json ----
// v: 2 = the 2.0 desktop default was applied once (spec v2 §5). A 1.1 state still at its 420×800 default grows to 1180×760.
interface WinState { width: number; height: number; x?: number; y?: number; maximized?: boolean; theme: 'light' | 'dark'; bg?: string; v?: number }
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadState(): WinState {
  const def: WinState = { width: 1180, height: 760, theme: 'light', v: 2 };
  let st: WinState;
  try { st = { ...def, v: undefined, ...(JSON.parse(readFileSync(stateFile(), 'utf8')) as Partial<WinState>) }; } catch { return def; }
  if (st.v !== 2) {
    if (st.width === 420 && st.height === 800) { st.width = def.width; st.height = def.height; delete st.x; delete st.y; }
    st.v = 2;
  }
  return st;
}
const saveState = (s: WinState) => { try { writeFileSync(stateFile(), JSON.stringify(s)); } catch { /* read-only profile: ignore */ } };

// ---- app:// → dist/ with MIME types and SPA fallback; never leaves ROOT ----
function resolveFile(urlPath: string): string {
  const rel = decodeURIComponent(urlPath).replace(/^\/+/, '') || 'index.html';
  const file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) && file !== ROOT) return path.join(ROOT, 'index.html');
  return existsSync(file) && !file.endsWith(path.sep) ? file : path.join(ROOT, 'index.html');
}
async function serve(req: Request): Promise<Response> {
  const u = new URL(req.url);
  if (u.host !== 'eduattend') return new Response('Forbidden', { status: 403 });
  const file = resolveFile(u.pathname);
  const body = await readFile(file);
  return new Response(body, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream' } });
}

let win: BrowserWindow | null = null;

function createWindow() {
  const st = loadState();
  win = new BrowserWindow({
    width: st.width, height: st.height, x: st.x, y: st.y, minWidth: 380, minHeight: 600,
    backgroundColor: st.bg && HEX.test(st.bg) ? st.bg : BG[st.theme], show: false, autoHideMenuBar: true,
    icon: path.join(app.getAppPath(), 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false,
      additionalArguments: [`--app-version=${app.getVersion()}`],
    },
  });
  if (st.maximized) win.maximize();
  win.once('ready-to-show', () => win?.show());
  const persist = () => {
    if (!win || win.isDestroyed()) return;
    const cur = loadState();
    saveState({ ...cur, ...(win.isMaximized() ? {} : win.getBounds()), maximized: win.isMaximized() });
  };
  win.on('close', persist);
  win.on('resized', persist);
  win.on('moved', persist);
  win.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); openExternal(url); } });
  void win.loadURL(`${ORIGIN}/index.html`);
}

function openExternal(url: string) { if (/^https?:\/\//i.test(url)) void shell.openExternal(url); }

// ---- IPC (the whole surface the renderer can reach: see preload.ts) ----
ipcMain.handle('eduattend:saveFile', async (_e, name: unknown, data: unknown) => {
  if (typeof name !== 'string' || !(data instanceof ArrayBuffer || ArrayBuffer.isView(data))) return false;
  const safe = path.basename(name);
  const r = await dialog.showSaveDialog(win!, { defaultPath: path.join(app.getPath('documents'), safe) });
  if (r.canceled || !r.filePath) return false;
  await writeFile(r.filePath, Buffer.from(data instanceof ArrayBuffer ? data : data.buffer));
  shell.showItemInFolder(r.filePath);
  return true;
});
ipcMain.on('eduattend:openExternal', (_e, url: unknown) => { if (typeof url === 'string') openExternal(url); });
ipcMain.on('eduattend:theme', (_e, theme: unknown, bg: unknown) => {
  if (theme !== 'light' && theme !== 'dark') return;
  const color = typeof bg === 'string' && HEX.test(bg) ? bg : BG[theme];
  win?.setBackgroundColor(color);
  saveState({ ...loadState(), theme, bg: color });
});
ipcMain.handle('eduattend:checkUpdate', async () => {
  if (!app.isPackaged) return 'none';
  try { const r = await autoUpdater.checkForUpdates(); return r?.isUpdateAvailable ? 'ready' : 'none'; } catch { return 'error'; }
});
ipcMain.on('eduattend:restart', () => autoUpdater.quitAndInstall(true, true));

// ---- updates: download in the background, install when the app quits (platforms.md §4) ----
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.on('update-downloaded', (info) => win?.webContents.send('eduattend:update-ready', info.version));

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  void app.whenReady().then(() => {
    protocol.handle('app', serve);
    // camera (QR scan) only for our own origin
    const ours = (origin: string) => origin === ORIGIN;
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' && ours(new URL(wc.getURL()).origin)));
    session.defaultSession.setPermissionCheckHandler((_wc, perm, origin) => perm === 'media' && ours(origin));
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
