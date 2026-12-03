Status: DONE
Needs: P10
Touches: android/app/src/main/res/**, public/icons/**, public/favicon*, public/manifest*, build/icon.ico, tools/icon/**, tools/make-ico.mjs, package.json (scripts, devDependencies), electron/main.ts (icon path only)
Model: Sonnet 5.5 · medium — mechanical asset pipeline with a precise spec
Chain: no
Deploy: no (ships with the next release) · Screenshots: ≤3
Read: CLAUDE.md, docs/DESIGN.md §Icon, tools/icon/geo.py

## Why it's blurry now
`@capacitor/assets` produced PNG layers and `mipmap-anydpi-v26/ic_launcher.xml` wraps them in `<inset android:inset="16.7%">`, so a raster is scaled down then up by the launcher. Windows/Electron uses a single raster too.
## Do
- **Android: vector adaptive icon.** Convert the mark (`assets/icon/eduattend/foreground.svg`, one path + radial gradient) to `res/drawable/ic_launcher_foreground.xml` (VectorDrawable, viewport 108×108, path scaled so the mark sits inside the 66 dp safe circle: about 62 dp across, optically centred — the drop side is heavier, nudge 1 dp left/down), gradient via `<aapt:attr name="android:fillColor"><gradient android:type="radial" …>` (API 24+, our minSdk). `ic_launcher_background.xml` = solid `#FDFBF4` (color resource). `ic_launcher_monochrome.xml` = same path, solid black. `mipmap-anydpi-v26/ic_launcher*.xml` reference the drawables directly, **no inset**. Keep legacy PNG mipmaps for API < 26, rendered from SVG with `@resvg/resvg-js` at exact pixel sizes (48/72/96/144/192), not resized.
- Write `tools/icon/build-icons.mjs` (one command `npm run icons`) that regenerates: the vector drawables (from the SVG path data), legacy mipmaps, PWA icons 192/512 + maskable 512 (mark at 70 % on cream), apple-touch 180, `favicon.svg` (the mark only, transparent) + `favicon.ico` 16/32/48, Windows `build/icon.ico` with every size rendered separately (16, 20, 24, 32, 40, 48, 64, 128, 256 — small sizes from a 1.08× bolder variant so they don't go soft) and `build/icon.png` 512 for Electron's window/taskbar.
- Electron: `BrowserWindow({ icon })` uses the .ico on Windows so the title bar and taskbar are sharp.
## Done when
- [x] `npm run icons` regenerates everything deterministically (re-running gives no git diff)
- [x] Contact sheet `docs/preview/icons.png` (rendered by the script) shows each size at 1:1 and 4×: edges crisp, mark inside the safe circle on circle/squircle/rounded masks
- [ ] Release build (next `[release]`) shows a sharp icon on the Android launcher and Windows taskbar (state that the device check is pending)
## Log
- 2026-12-03: `npm run icons` (tools/icon/build-icons.mjs) replaces make-ico.mjs (`icons:ico` script removed). Vector drawables from foreground.svg path; adaptive xml no inset; old PNG layers + drawable-v24 template foreground + mipmap-ldpi removed; legacy mipmaps rendered at exact sizes. Re-run = no diff.
- Mark is 52 dp wide, not 62: the 33 dp safe-circle radius (farthest point = the drop) is the binding limit.
- Contact sheet is an SVG→PNG via resvg, so the 4× row is smoothed, not pixelated.
- Also touched `index.html` (favicon links → favicon.svg + favicon.ico), one line outside Touches. `public/icon.svg` left as is.
- Pending: the device check (Android launcher, Windows taskbar) happens on the next `[release]` build.
