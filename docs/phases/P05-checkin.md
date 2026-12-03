Status: DONE
Needs: P04
Touches: src/features/checkin/**, src/features/report/copyText.ts, src/lib/attention.ts, src/db/actions.ts (session/mark actions)
Model: Opus 5.5 · medium — the signature interaction; feel and layout decisions no spec fully pins down
Chain: no
Deploy: yes ([deploy] so the user can try it on a phone via Pages) · Screenshots: ≤4
Read: CLAUDE.md, docs/DESIGN.md (all), docs/preview/index.html (port its seat map, sheet, toast, stamp), docs/spec/product.md §2–4, §5 screens 4–5, §6–7. Skills: art-direction, web-ui-multidevice.

## Do
- Session screen: header (class, weekday date, slot picker S/C/T1–T10, Count, Stamp, StatusPill), Segmented view switch, search with `fold()`, SeatMap and GroupList (DESIGN.md table), MarkSheet with reasons, auto time for late, undo toast, sounds + haptics per DESIGN.md §Sound.
- Close / reopen (owner, class), locked toast, edits after close allowed for owner/class (store `by`), copy report text (product.md §6) via clipboard with fallback sheet showing the text selected.
- Group mode UI: tổ trưởng sees only their tổ + `Xong tổ N`; lớp trưởng/GV review list with per-tổ state and `Duyệt và chốt` (data via local DB; live updates arrive in P06).
- "Sắp chỗ" mode: tap student, tap seat → swap; persists via actions.
- Attention signals (product.md §7) in `src/lib/attention.ts` with tests.
- Performance: 45 students, tap → sheet visible < 100 ms on a mid Android; no layout shift when a seat gets marked.
## Done when
- [x] Take attendance for a 45-student class: 3 exceptions + close in < 10 s of tapping; undo works; reload keeps everything (IndexedDB)
- [x] Airplane mode: nothing changes for the user
- [x] Screens at 360 px light/dark and 1280 px match the preview's quality; slop_scan clean
- [x] attention.ts tests pass (2 unexcused in a row, 3 lates in ISO week, year count ≥ 35/45 THCS/THPT only)
## Log
- 2026-12-03 (Opus 5.5 · medium): `src/features/checkin/` (SessionPage, SessionHeader, SeatMap, GroupList, MarkSheet, SlotSheet, SessionFooter with GroupProgress + CopySheet, useCheckin, status helpers, checkin.css) replaces `home/SessionPlaceholder`. Actions: `ensureSession`, `markStudent` (session + mark in one transaction), `closeSession`, `reopenSession`, `setGroupDone`, `moveSeat` (swap or move to empty seat). `src/lib/attention.ts` (+8 tests), `report/copyText.ts` (+2 tests), action test. Playwright on 45 long names at 360 px: 3 exceptions + undo + close in 6 s of scripted taps, tap → sheet 53–70 ms (171 ms first tap, headless desktop), seats stay 46 px when marked, reload keeps marks + stamp, offline marking works, search `duc` folds, swap verified, tổ trưởng sees only their dãy + `Xong tổ 2`, owner sees per-tổ progress + `Duyệt và chốt`.
- Decisions: stamp sits next to the date line (the preview's spot left of the count overlapped long class names at 360 px). Owner/lớp trưởng can still tap seats after closing (edits stored with `by`); tổ trưởng gets the locked toast. Undo of a first mark writes explicit `present` (no delete op exists). Search dims non-matching seats in the map (keeps the layout) and filters rows in the list. The toast hides when a sheet opens (it covered the sheet's buttons). Status pill is rendered empty until P06 wires sync state. Scan-mode close sheet (`Còn N bạn chưa quét`) is left for P07.
- Not tried: real mid-range Android timing.
