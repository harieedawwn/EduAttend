# Platforms, builds, updates, CI

One web build (`dist/`, Vite `base: './'`, hash routing) is used everywhere: GitHub Pages, the Android OTA bundle, the Capacitor shell and the Electron shell. Platform differences live in `src/platform/` behind small interfaces (`isNative()`, `isElectron()`, `saveFile()`, `haptic()`, `openExternal()`, `updater`).

## 1. Targets
| Target | Tech | Where it comes from | Update path |
|---|---|---|---|
| Web / PWA | Vite + `vite-plugin-pwa` (workbox, `registerType: 'prompt'`) | https://harieedawwn.github.io/EduAttend/ | service worker, applied silently (§4) |
| Android | Capacitor 8 (`appId: vn.eduattend.app`, `androidScheme: 'https'`) | GitHub Release `EduAttend.apk` (+ `.aab` for Play later) | Capgo OTA for web code; new APK only when native code changes |
| Windows | Electron (latest stable) + electron-builder NSIS (per-user, no admin) | GitHub Release `EduAttend-Setup.exe` | electron-updater from GitHub Releases, differential (blockmap) |
| API | Cloudflare Worker `eduattend-api` + D1 `eduattend` | GitHub Actions deploy | every `[deploy]` |

Stable download links (put in Settings → Tải app and README):
- `https://github.com/harieedawwn/EduAttend/releases/latest/download/EduAttend.apk`
- `https://github.com/harieedawwn/EduAttend/releases/latest/download/EduAttend-Setup.exe`

## 2. Versioning
- `package.json` `version` = product version (1.0.0). `BUILD` = head commit time in minutes (`$(( $(git log -1 --format=%ct) / 60 ))`), identical in every workflow for the same commit and always increasing; injected as `__APP_VERSION__` and `__BUILD__` by Vite `define`.
- Android `versionCode` = `BUILD`, `versionName` = version. `NATIVE_CODE` = an integer in `src/platform/native-code.ts`, bumped by hand only when native config/plugins change.
- `public/ota/manifest.json` is generated at deploy: `{ "version": "1.0.1", "build": 29812345, "url": "bundle-<BUILD>.zip", "sha256": "…", "nativeCode": 1, "notes": ["…"] }`.

## 3. Android (Capacitor 8)
- Plugins: `@capacitor/app`, `@capacitor/haptics`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/splash-screen`, `@capacitor/status-bar`, `@capgo/capacitor-updater` (`autoUpdate: false`). No `REQUEST_INSTALL_PACKAGES`.
- Icons: `@capacitor/assets` from `assets/icon/eduattend/` (foreground/background/monochrome for adaptive + themed icons; `icon.svg` for legacy). Generate PNGs in CI or commit the generated `android/app/src/main/res` (commit — fewer CI moving parts).
- Splash: Android 12 `windowSplashScreenBackground = #FDFBF4` (cream, same as the icon tile), `windowSplashScreenAnimatedIcon` = a transparent drawable; `SplashScreen.hide()` right after `runSplash()` mounts its overlay (launchAutoHide false, fade 0).
- Status bar: overlay on, style follows theme; respect `env(safe-area-inset-*)`.
- `android/` is committed. JDK 21, compileSdk/targetSdk 36, minSdk 24.
- Signing in CI from secrets (§7). Release build: `./gradlew assembleRelease bundleRelease`; rename the APK to `EduAttend.apk`.

## 4. Smart updates (no "check for updates" needed)
Common rules: never interrupt a teacher mid-action; apply when the app is hidden or at next cold start; after an update show one toast `Đã cập nhật lên 1.0.3` with `Có gì mới` (notes from the manifest). Checks run at start, on return to foreground if the last check is > 30 min old, and every 2 h while open. Settings keeps a manual `Kiểm tra cập nhật`.
- **Web**: `registerSW({ onNeedRefresh })` → remember `updateReady`; on `visibilitychange` to hidden (or the next launch) call `updateSW(true)`. Skip SW entirely on native/Electron.
- **Android**: at boot call `CapacitorUpdater.notifyAppReady()` first (rollback protection). Then fetch `https://harieedawwn.github.io/EduAttend/ota/manifest.json` (no-cache). If `nativeCode > NATIVE_CODE` → banner `Có bản cài mới cho điện thoại` + `Tải bản mới` (opens the APK link in the browser). Else if `build > __BUILD__` → `download({ url, version: String(build), checksum: sha256 })` then `next({ id })` (applies on next background/kill). Delete old bundles after success (`list()` + `delete()`), keep current + previous.
- **Windows**: `autoUpdater.autoDownload = true`, `autoInstallOnAppQuit = true`; on `update-downloaded` send an IPC event → small chip in Settings and a toast `Có bản mới. Sẽ dùng khi mở lại app` + `Mở lại ngay` (→ `quitAndInstall(true, true)`).

## 5. Saving and sharing files (`saveFile(name, blob, mime)`)
- Web: `<a download>` with an object URL; in Zalo/Facebook in-app browsers (UA contains `Zalo`/`FBAN`/`FBAV`) show "Mở bằng trình duyệt để tải" with the page link copyable.
- Android: `Filesystem.writeFile({ directory: Cache, path, data: base64 })` → `Share.share({ files: [uri] })` (teacher picks Zalo, Drive, Files…).
- Electron: IPC → `dialog.showSaveDialog` (default folder Documents) → `fs.writeFile`; then `shell.showItemInFolder`.

## 6. Electron
- `electron/main.ts`: `protocol.handle('app', …)` serving `dist/` with correct MIME types and SPA fallback; window 420×800 default, min 380×600, remembers size/position; `backgroundColor` from the stored theme; single-instance lock; external links → `shell.openExternal`; permission handler allows camera only for `app://eduattend`.
- `electron/preload.ts` exposes `window.eduattend = { saveFile, onUpdateReady, restartToUpdate, version }` via `contextBridge`; `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
- electron-builder: `appId vn.eduattend.app`, `productName EduAttend`, NSIS `oneClick: true, perMachine: false`, `artifactName: EduAttend-Setup.${ext}`, publish provider `github` (owner harieedawwn, repo EduAttend). Icon `build/icon.ico` generated from `assets/icon/eduattend/icon.svg` (256, 128, 64, 48, 32, 16).
- Unsigned: SmartScreen warns on first install. Documented in docs/SETUP.md.

## 7. GitHub Actions
Secrets (Settings → Secrets and variables → Actions): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Every workflow must work (and say what's missing in the job summary) when some secrets are absent.

- `ci.yml` — on push and PR: `npm ci`, typecheck, unit tests, `vite build`, worker tests. Fast (< 4 min).
- `deploy.yml` — on push to `main` whose head commit message contains `[deploy]` or `[release]`, and `workflow_dispatch`:
  1. `worker` job: if Cloudflare secrets exist → `npx wrangler deploy` (auto-provisions D1) → parse the `https://…workers.dev` URL from the output → job output `api`. Smoke test `GET /api/health`.
  2. `web` job (needs worker): build with `VITE_API_BASE=<api>` (empty → local-only mode), zip `dist/` as `ota/bundle-<BUILD>.zip`, write `ota/manifest.json` (sha256 of the zip), upload to Pages with `actions/upload-pages-artifact` + `actions/deploy-pages` (permissions `pages: write`, `id-token: write`).
- `release.yml` — on push to `main` whose message contains `[release]`, and `workflow_dispatch`:
  1. `android` (ubuntu-latest): JDK 21 (temurin), `android-actions/setup-android`, `npm ci && npm run build && npx cap sync android`, decode keystore → `android/app/release.jks`, gradle signing config reads env vars, `assembleRelease bundleRelease`. If keystore secrets are missing: build `assembleDebug`, upload `EduAttend-debug.apk` as a workflow artifact only, and write a warning to the job summary.
  2. `windows` (windows-latest): `npm ci && npm run build && npx electron-builder --win --publish never`.
  3. `publish` (needs both): create/update release `v${version}` with `softprops/action-gh-release`, files: `EduAttend.apk`, `EduAttend.aab`, `EduAttend-Setup.exe`, `EduAttend-Setup.exe.blockmap`, `latest.yml`; body from `CHANGELOG.md` section of this version.
- Concurrency groups per workflow; cache npm and Gradle.
