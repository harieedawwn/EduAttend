# Handoff — EduAttend (for a fresh manager chat)
Updated 2026-12-04 · v2.1.0 · all phases P01–P29 DONE.

## What it is
Attendance app for Vietnamese teachers (GVCN, lớp trưởng). One Vite + React 19 + TS build → web (GitHub Pages), Android APK (Capacitor 8), Windows EXE (Electron). Optional API: Cloudflare Worker `eduattend-api` + D1 (Free plan). Read `CLAUDE.md` first (rules, commands, code map), then `docs/spec/v2.md` (2.0 spec, wins over older specs). Research facts: `docs/spec/notes.md`.
- Repo: https://github.com/harieedawwn/EduAttend (public; Pages source = GitHub Actions)
- Web: https://harieedawwn.github.io/EduAttend/ · APK/EXE: `…/releases/latest/download/EduAttend.apk` / `EduAttend-Setup.exe` · API: https://eduattend-api.eduattend.workers.dev

## Your role
You are the **manager** (user's skill `the-manager`): decide, write specs/phases, fix small things yourself, hand big work to Claude Code executors via `docs/phases/P*.md` + the standard executor prompt (in the-manager skill §8). Reply in **Vietnamese, short**, tables for comparisons. Light tasks: just do them. Ask only when truly blocked, always with a default. If a clearly better way exists, do it and say why in 1 line. Never speculate about the user's identity/job. The user wants low quota use: read narrowly (grep, line ranges), no long code in chat.

## How to work in the repo
- Clone/sync: `git fetch -q --depth=50 origin +main:refs/remotes/origin/main && git reset -q --hard origin/main` (plain `git fetch` fails on the shallow clone). Push straight to `main`. Commit footer:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` + `Claude-Session: <this chat's session URL>`.
- `[deploy]` in a commit message → web + Worker deploy. `[release]` → also APK + EXE + GitHub Release; bump `package.json` version and add a plain-Vietnamese `CHANGELOG.md` entry first. Apps self-update (Capgo OTA for web layer, electron-updater, APK install-over).
- Check CI with `gh run list -R harieedawwn/EduAttend -L 5`; failed-job logs via `gh api repos/harieedawwn/EduAttend/actions/jobs/<id>/logs`.
- Android/Windows builds only in Actions. Excel check locally: `XLSX_OUT=/tmp/x.xlsx npx vitest --run attendanceWorkbook` then `soffice --headless --convert-to pdf`.
- New work = new phase file (template: any existing P*.md: Status/Needs/Touches/Model/Chain/Deploy/Read, Do, Done when, Log). Number parallel-safe phases next to each other. Bugs from the user can also go in `docs/INBOX.md`.

## The user — likes / dislikes (important)
- **Never hand-draw art in code** (icons, illustrations, mascots, cursors). Rejected repeatedly ("xấu"). Use the user's assets in `assets/`, lucide icons, or real UI.
- Icon (blue tick + red drop, user's own design) and splash animation (0.95 s, one silhouette per frame) are **APPROVED and locked**. Don't redesign.
- Sounds: paper card on soft wood (Kenney CC0 Foley), **not** wooden/folk drums. Picks in `docs/DESIGN.md`.
- Palettes (renamed 2026-12-04): **Đỏ** (`son`, default), **Xanh dương** (`muc`), **Trắng** (`trang`); dark themes soft (warm graphite, not red-on-black). Colours/radii/durations only in `src/styles/tokens.css`.
- 2.0 look: squarer corners (4–12 px), mature, light shadows, text ≥16 px + "Chữ lớn" switch. One UI for everyone (no "simple mode").
- Target users include older teachers: words on buttons, school vocabulary (sĩ số, P/K/T, STT, GVCN), never move controls between versions, undo everywhere, nothing lost.
- Guide/tutorial uses the user's pixel hand cursor (`assets/guide/hand-cursor.svg`) with fast click easing.
- User likes being corrected with reasons; dislikes Opus/high everywhere AND everything on cheap models — mix per phase with a reason.

## Key decisions (don't re-litigate without new facts)
- Attendance only. Out: grades, timetable, parent accounts/online leave, SMS/Zalo sending, seat map (removed in 2.0), cloud school dashboard, direct SMAS/vnEdu import (they only accept their own templates; we offer "Sao chép cột Nghỉ P/K").
- Sync: per-mark rows, LWW by HLC, server `seq` cursor, outbox. Roles owner/class (2.1 removed group/student), 8-char Crockford invite codes (hashed server-side).
- **Privacy (v2.md §3):** names, reasons, notes are end-to-end encrypted (class key wrapped per invite/recovery code, PBKDF2). Reason: Luật BVDLCN 91/2025 + NĐ 356/2025 (health = sensitive), D1 is abroad. Never send personal fields in plaintext. Recovery code also wraps the key — losing it + all devices = data unreadable.
- Excel: own OOXML writer on fflate (no exceljs). Three templates: M1 tháng, M2 học kỳ/cả năm, M3 tuần with hidden `_ea_meta` (used by "Gộp sổ kiểm diện" on desktop). Header uses free-text "Đơn vị chủ quản" (no hard-coded Phòng GD&ĐT). Never cite Thông tư 32/2020 (replaced by TT 15/2026); TT 22/2021 (amended by TT 89/2026) 45-buổi rule still used.
- Students: `enrolledAt`/`archivedAt` so transferred students stay in past months. Semesters: `sem2Start` 01-18, `yearEnd` 05-31 (editable). Holiday sessions excluded from counts.
- Desktop ≥960 px: left menu; Sổ chuyên cần grid is view-only until "Chỉnh sửa sổ" (P/K/T/Delete keys). Electron default window 1180×760.
- Free-plan capacity (measured, `worker/test/quota.test.ts`): binding limit = D1 rows written 100k/day → roughly 1,350 classes/day (only tap mode since 2.1). Quota resets 07:00 VN. Scan mode is gone, so scan-session compaction no longer applies.

## Gotchas already hit (avoid repeating)
- Android stuck on native splash → must call `SplashScreen.hide()` (`src/platform/nativeSplash.ts`).
- Blurry launcher icon → vector drawable, not inset PNG layers.
- Inline SVG gradient ids clash when the first copy is `display:none` → unique ids per copy.
- Pages deploy "No artifacts named github-pages" → fixed by `actions/upload-pages-artifact@v4` (2026-12-04). If deploy fails again, re-run `gh workflow run deploy.yml` before changing code.
- Push prints "This repository moved" — harmless.
- Gemini reviews are useful but overstate law and sometimes repeat; verify legal/dated claims with a search before acting, and note unverified ones in notes.md.
- Don't run setup scripts for 429 errors; none needed (docs/SETUP.md).

## Setup (done by the user, verified)
Secrets in GitHub: Android keystore (4), Cloudflare token + account id. `.jks` never in repo. Guides: `docs/SETUP.md`, real-device checks: `docs/TESTING.md`.

## Next
2.1 simplify done (P26–P29, spec docs/spec/v2.1-simplify.md: scan, student cards, tổ trưởng/group mode removed). Wait for bugs/wishes.
