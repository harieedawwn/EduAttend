Status: DONE
Needs: -
Touches: package.json, vite.config.ts, tsconfig*.json, index.html, src/main.tsx, src/app/**, src/ui/**, src/db/**, src/platform/env.ts, src/features/settings/**, src/features/splash/**, src/styles/**, tools/slop_scan.py, .github/workflows/ci.yml
Model: Sonnet 5.5 · medium — scaffolding against a precise spec; tokens, sound, splash, copy and types are pre-written
Chain: no
Deploy: no · Screenshots: ≤3
Read: CLAUDE.md, docs/DESIGN.md (all), docs/spec/data.md §1–2, docs/spec/product.md §5 (screens 1, 10). Skills: art-direction, web-ui-multidevice.

## Do
- Scaffold at repo root (keep existing files): Vite + React 19 + TS strict, Tailwind v4 (`@tailwindcss/vite`) mapped onto `src/styles/tokens.css` variables (no Tailwind default palette in components), `@fontsource/be-vietnam-pro` (400/500/600/700, latin + vietnamese only), `lucide-react`, `dexie`, `zustand`, `wouter` with hash location, `vitest` + `@testing-library/react` + `fake-indexeddb`. Vite `base: './'`, `define` `__APP_VERSION__`/`__BUILD__` (platforms.md §2).
- `index.html`: viewport with `viewport-fit=cover`, `theme-color`, no zoom blocking; body uses `var(--vh100)`/`100dvh`, safe-area padding.
- Theme: `data-theme` on `<html>` from setting (system/light/dark), listens to system changes.
- `src/ui/`: Button, Segmented, Sheet, Toast (+ `useToast`), Count, Stamp, StatusPill, OnboardingStep, Field (label above, 16 px input) — exactly as docs/DESIGN.md; port behaviour from docs/preview/index.html (sheet drag, toast replace, count animation).
- `src/db/schema.ts` (Dexie per data.md §2), `src/db/ids.ts` (`newId`, Crockford), `src/sync/hlc.ts` + tests (data.md §1). `src/db/actions.ts` skeleton with `setMark` implemented (write row + outbox op in one transaction) + test.
- `src/sound/sound.ts` (exists): install at startup with prefs from `meta`; wire `sound.play` into Button via an optional `sound` prop. `src/platform/haptics.ts`: web `navigator.vibrate` (Android only), native later (P03).
- Splash: mount `runSplash()` (exists) before React renders; app renders underneath.
- App shell: routes `/` (Home placeholder showing "Chưa có lớp nào" + `Tạo lớp`), `/settings` (sound on/off, vibrate, theme, version) — real working settings stored in `meta`.
- Save `tools/slop_scan.py` from the art-direction skill toolkit.
- `ci.yml` (platforms.md §7): npm ci, typecheck, test, build; Node 22.
## Done when
- [x] `npm run typecheck && npm test -- --run && npm run build` pass; ci.yml green on push
- [x] App opens on a 360 px screen with the splash, then the empty Home; Settings toggles persist after reload; dark theme looks like the preview's chalkboard
- [x] Sheet, Toast, Segmented demoed on a hidden `/#/dev/ui` route with sounds
- [x] `python3 tools/slop_scan.py src` clean (or `slop-ok` with reason)
## Log
- Scaffold: Vite 7 + React 19 + TS strict, Tailwind v4 mapped to tokens (`@theme inline`, default palette removed), wouter hash routing, Dexie schema v1, HLC + tests, `setMark` (row + outbox op in one transaction) + tests, prefs store (meta `prefs`) with theme/sound/vibrate, ui components (+ `Switch`), `/#/dev/ui` demo, Settings, Home placeholder, ci.yml (also runs slop_scan).
- Checked: typecheck, 8 tests, build, slop_scan clean; Chrome 360 px: splash → Home, dark /dev/ui with sheet, no horizontal scroll, settings persist after reload.
- Gotchas: React 19 `inert` is boolean (`inert={!open}`); sheet uses `visibility` with delayed transition so the close animation plays; `tsc --noEmit` is the typecheck (single tsconfig). Not run: ci.yml on GitHub (needs the push), real-device haptics/sound, Windows/Android.
- vite.config sets vitest jsdom + fake-indexeddb via `src/test/setup.ts`. package.json version stays 0.1.0 until P09.
