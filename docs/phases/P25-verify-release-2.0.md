Status: DONE
Needs: P24
Touches: any (fixes only), package.json, CHANGELOG.md
Model: Sonnet 5.5 · high — verify pass against the spec before a public release
Chain: no
Deploy: yes ([release] 2.0.0) · Screenshots: ≤6
Read: CLAUDE.md, docs/spec/v2.md (all), docs/TESTING.md
## Do
- Walk every v2.md section and tick it against the running app (web + Electron dev); fix gaps. Messy data: 45 students, long names, a transferred student, a holiday, a 5-day absence, 360 px, dark, Chữ lớn, airplane mode.
- Quota test still within P16 targets after encryption overhead; e2e sync tests green.
- Update docs/TESTING.md with the 2.0 real-device checks; bump 2.0.0, CHANGELOG in plain Vietnamese.
## Done when
- [x] Every v2.md section ticked in this Log with how it was checked
- [x] Release workflow green (deploy, ci, release all success on b254ebd); release v2.0.0 has APK, AAB, EXE, latest.yml; Pages returns 200 (APK/EXE download URLs answer 401 only through this sandbox proxy, not tested from outside)
## Log
- 2026-12-04 verify pass (no code fixes were needed):
  - §1 principles: grep + e2e: no "bàn" string left in UI (only the `Seat` type comment and a sound comment); daily path unchanged (open → class → tap).
  - §2 data: `enrolledAt/archivedAt` (lib/enrolment + stats tests), `Mark.reasons/note`, `Session.status 'holiday'`, `sem2Start/yearEnd/schoolYearStart`, `view 'map'→'list'` migration (db/actions.test); fontScale in appSettings. Checked by the 271 unit tests (all green).
  - §3 privacy: `crypto/` (AES-GCM, PBKDF2 600k wrap), `sync/privacy.test.ts`, worker 426 for old clients; worker 43 tests green. Not re-checked on two real devices (TESTING #14).
  - §4 phone UI: new `e2e/v2.spec.ts` — 45 students incl. a 8-word name, 360 px, dark + Chữ lớn, no horizontal overflow, "Có mặt 45/45" summary, mark sheet with reason chips + note, Nghỉ P 1 after marking. Screenshot read by eye.
  - §5 desktop: same spec at 1180×760: all 7 menu items, Sổ chuyên cần view-only until "Chỉnh sửa sổ" then "Đang chỉnh sửa", Thống kê HK1/HK2. Electron default 1180×760 + one-time 420×800 replacement read in electron/main.ts; not run in a real Electron window.
  - §6 exports: exports.test.ts / print.test.tsx green (header, `_ea_meta` veryHidden, real formulas). Deviation: PDF uses `window.print()` on web **and** Electron (no `printToPDF`; Electron's print dialog has "Save as PDF"); the APK hides print and shares the .xlsx. Not opened in real Excel.
  - §7 school: school.test.ts green (merge, backup/restore, new year).
  - Quota: worker quota test: tap ≤ 50, group ≤ 100, scan 300 rows/day (≤ 330) after encryption (ciphertext is stored as text, row counts unchanged). e2e sync tests green (3 existing + 2 new).
  - typecheck, build, slop_scan clean. Version 2.0.0 (package.json + lock), CHANGELOG, TESTING #14–20 added.
