Status: CLAIMED 2026-12-03T09:17Z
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
- [ ] `[deploy]` commit → Pages serves the app at https://harieedawwn.github.io/EduAttend/ and `ota/manifest.json` (Worker step skipped cleanly if secrets absent)
- [ ] `workflow_dispatch` of release.yml produces APK (signed if secrets exist, else debug artifact) and EXE artifacts; logs show no errors
- [ ] Unit tests for manifest comparison (build / nativeCode decisions) and saveFile platform selection
- [ ] docs/SETUP.md still matches what the workflows expect (secret names, steps)
## Log
