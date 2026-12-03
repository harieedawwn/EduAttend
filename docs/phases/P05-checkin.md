Status: CLAIMED 2026-12-03 10:12 UTC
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
- [ ] Take attendance for a 45-student class: 3 exceptions + close in < 10 s of tapping; undo works; reload keeps everything (IndexedDB)
- [ ] Airplane mode: nothing changes for the user
- [ ] Screens at 360 px light/dark and 1280 px match the preview's quality; slop_scan clean
- [ ] attention.ts tests pass (2 unexcused in a row, 3 lates in ISO week, year count ≥ 35/45 THCS/THPT only)
## Log
