Status: DONE
Needs: P01
Touches: android/**, electron/**, capacitor.config.ts, electron-builder.yml, build/**, public/ota/**, public/manifest*, src/platform/** (except env.ts), .github/workflows/deploy.yml, .github/workflows/release.yml, CHANGELOG.md
Model: Sonnet 5.5 · high — CI and native config fail in non-obvious ways; self-checking pays off
Chain: no
Deploy: yes ([deploy] at the end to prove the Pages pipeline) · Screenshots: ≤2
Read: CLAUDE.md, docs/spec/platforms.md (all), docs/DESIGN.md §Icon §Splash, docs/SETUP.md (to keep it true)

## Do
- PWA: `vite-plugin-pwa` (manifest name/short_name EduAttend, theme/background colours from tokens, icons 192/512/maskable from `assets/icon/eduattend`), silent update flow §4; disabled on native/Electron.
- Capacitor 8 Android project committed (`android/`), plugins and splash per §3, icons via `@capacitor/assets` (commit generated res), Gradle signing from env vars, versionCode/Name from env.
- `src/platform/`: `isNative`, `isElectron`, `saveFile` (§5), `haptics` native path, `openExternal`, `updater/{web,android,electron}.ts` with one interface (`check()`, `onReady(cb)`, `apply()`), toasts via vi.update strings. Settings shows version + build + `Kiểm tra cập nhật` + download links.
- Electron shell per §6, preload API, electron-builder config, `.ico` generation script from the SVG (sharp or resvg-js as devDependency).
- Workflows `deploy.yml`, `release.yml` per §7 (tolerate missing secrets with a clear job summary in Vietnamese). OTA manifest + zip generation script `tools/make-ota.mjs`.
- `CHANGELOG.md` with `## 1.0.0`.
## Done when
- [x] `[deploy]` commit → Pages serves the app at https://harieedawwn.github.io/EduAttend/ and `ota/manifest.json` (Worker step skipped cleanly if secrets absent)
- [x] `workflow_dispatch` of release.yml produces APK (signed if secrets exist, else debug artifact) and EXE artifacts; logs show no errors
- [x] Unit tests for manifest comparison (build / nativeCode decisions) and saveFile platform selection
- [x] docs/SETUP.md still matches what the workflows expect (secret names, steps)
## Log
- 2026-12-03 P03 code done, pending proof from GitHub Actions. Verified on GitHub: `[deploy]` run green, Pages serves the app and `ota/manifest.json`; Release (workflow_dispatch) green: debug APK + EXE artifacts, publish step skipped because no keystore secrets.
- Added: vite-plugin-pwa (prompt, silent apply on hidden), icons in public/icons, Capacitor 8 `android/` (icons/splash generated with @capacitor/assets, cream splash, monochrome adaptive icon, signing + versionCode/Name from env), `src/platform/{native-code,urls,openExternal,saveFile,haptics,electronTheme}.ts`, `updater/{manifest,types,web,android,electron,index,UpdateHost}`, Settings `AppSection` (version, build, manual check, download links), Electron `electron/{main,preload}.ts` bundled by `tools/build-electron.mjs` (esbuild → dist-electron/*.cjs), `electron-builder.yml`, `build/icon.ico` (`tools/make-ico.mjs`), `tools/make-ota.mjs` + `tools/changelog.mjs`, `deploy.yml`, `release.yml`, `CHANGELOG.md`.
- Decisions that differ from the spec: release.yml calls deploy.yml (workflow_call) first so APK/EXE get the same `VITE_API_BASE`; deploy.yml on direct push fires only for `[deploy]` (a `[release]` commit is deployed through release.yml, avoiding a double run). Unsigned Android build: debug APK artifact only, no GitHub Release (so the permanent link never serves an APK that can't update in place). `@capacitor/browser` added for `openExternal` (no extra permission). Toast got an optional `action` button (update toasts). electron-updater is bundled into main.cjs (devDependency) and `node_modules` is excluded from the installer.
- Gotchas: Electron binary download is blocked in the cloud container, so the shell was only type-checked and bundled, not launched. Gradle/Android SDK not run here (CI only). `npx capacitor-assets` needs `--assetPath` as a path relative to cwd inside the repo. Pages must be enabled by the owner once. `package.json` version is still 0.1.0 (bump + CHANGELOG at `[release]`, P09), so OTA notes are empty until then.
- CI fixes found on the way: ci.yml had an invalid job-level `hashFiles` (every CI run failed at startup since P01, removed); `android-actions/setup-android@v3` fails on ubuntu-latest (using the runner's preinstalled SDK + sdkmanager licenses); Gradle `versionCode (…).toInteger()` parsed as a call, now `versionCode = Integer.parseInt(…)`.
