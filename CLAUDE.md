# EduAttend

Attendance app for Vietnamese schools: default-present class list, 1–2 taps per exception, works offline, syncs between teacher / lớp trưởng, monthly Excel register. Ships as web (GitHub Pages), Android APK (Capacitor 8) and Windows EXE (Electron) from one Vite + React + TS build. API: Cloudflare Worker + D1 (optional — without it the app is a local notebook). Target: v2.1.0 (2.1 removed scan check-in and group-leader mode: docs/spec/v2.1-simplify.md) (spec: docs/spec/v2.md wins over older specs).

## Commands
- `npm ci --no-audit --no-fund` · `npm run dev` · `npm run build` · `npm run typecheck` · `npm test -- --run --reporter=dot`
- Worker: `cd worker && npm test -- --run --reporter=dot` · local `npx wrangler dev`
- UI checks: `python3 tools/slop_scan.py src` · screenshots with Playwright using system Chrome (`CHROME_PATH`, `/usr/bin/google-chrome`), never download browsers
- Android/Windows builds run only in GitHub Actions (docs/spec/platforms.md §7); don't try them in a cloud session.

## Code map
- `src/constants/vi.ts` — every UI string. `src/types/attendance.ts` — domain types (source of truth).
- `src/styles/tokens.css` — design tokens. `src/ui/` — shared components (DESIGN.md table).
- `src/db/` — Dexie schema + `actions.ts` (the only place that writes data; each action also queues an Op).
- `src/sync/` — HLC, outbox, sync client. `src/platform/` — web/Android/Electron adapters, updater, saveFile, haptics.
- `src/features/<name>/` — onboarding, roster, checkin, report, people, settings, splash.
- `src/sound/sound.ts` + `public/sfx/` — UI sounds (paper on wood). `assets/icon/eduattend/` — app icon sources.
- `worker/` — Cloudflare Worker (own package.json), `worker/schema.sql`.
- `electron/`, `android/` — platform shells. `.github/workflows/` — ci, deploy, release.

## Rules
- Read only the spec sections your phase lists. Specs: docs/spec/product.md, data.md, platforms.md, excel.md, notes.md; design: docs/DESIGN.md (+ docs/preview/index.html as the visual reference).
- No string literals for UI text in components — add to `vi.ts`. No new colours, radii or durations outside `tokens.css`.
- Data writes only through `src/db/actions.ts`; never block a tap on the network.
- Files ≤ ~300 lines, one purpose each. TypeScript strict, no `any` without a comment saying why.
- Don't add: exceljs, vaul, Konsta UI, KV, face recognition, `REQUEST_INSTALL_PACKAGES`, analytics, any network call at startup other than sync/update checks.
- Test with real messy data: 45 students, long names with full diacritics ("Nguyễn Phạm Hoàng Bảo Ngọc"), duplicates, a 360 px wide screen, dark theme, airplane mode.
- Never hand-draw artwork (icons, illustrations, mascots, cursors) in code: use the user's assets in `assets/`, lucide icons, or real UI. The user has rejected AI-drawn art repeatedly.
- Secrets never in the repo. The web build must work with `VITE_API_BASE` empty.
- Personal fields (names, reasons, notes) leave the device only encrypted (docs/spec/v2.md §3). Never cite Thông tư 32/2020 (replaced by TT 15/2026).

## Workflow
Phases live in `docs/phases/P*.md` (status, scope, done-when). Bugs and wishes from the user: `docs/INBOX.md`. Commit messages: `[deploy]` deploys web + Worker; `[release]` also builds APK/EXE and publishes a GitHub Release. Bump `package.json` version and `CHANGELOG.md` before `[release]`.

## Compact instructions
Keep: current phase id and its Done-when list, files changed so far, failing test names, decisions that differ from the spec. Drop: file dumps, long logs, search results.
