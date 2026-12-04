Status: DONE
Needs: P21
Touches: electron/**, src/features/desktop/**, src/app/** (layout switch only), src/features/students/**, src/db/actions.ts (bulk edit); vi.ts: new `desktop` section only (runs in parallel with P23)
Model: Opus 5.5 · medium — new interaction design (grid editing with keyboard and drag) where feel matters
Chain: no
Deploy: no · Screenshots: ≤4
Read: CLAUDE.md, docs/spec/v2.md §1 §5, docs/DESIGN.md; load skills art-direction, web-ui-multidevice
## Do
- v2.md §5: Electron window defaults + one-time migration, ≥ 960 px layout with the left menu, Sổ chuyên cần grid (view-only → "Chỉnh sửa sổ" → keyboard/drag edit, undo, edited-cell dot), Thống kê, Học sinh management.
- Grid performance: 50 students × 31 days renders and edits without jank (virtualise only if needed).
## Done when
- [x] Keyboard flow works: arrows, P/K/T, Delete, drag-select + letter, Undo, Xong
- [x] Clicking in view-only mode never changes data (test)
- [x] Screenshots at 1280×800 and 1920×1080, light + dark; below 960 px the phone UI shows
## Log
- 2026-12-04 (P22): `src/features/desktop/`: `DeskShell` (≥ 960 px via `useWide`, left menu in spec order, class picker; last class kept in localStorage `ea-desk-class` so Cài đặt keeps the menu), `book/` (Sổ chuyên cần: `bookModel` pure month grid, `selection` pure cursor/range, `BookGrid` memo rows, `BookPage` toolbar + day details line), `stats/` (HK1/HK2/Cả năm split at sem2Start, "Cần chú ý": ≥ 2 K liên tiếp in the term or ≥ 35 buổi in the year, red at 45 for THCS/THPT), `students/StudentsDesk` (replaces RosterPage on /roster when wide: tổ select per row, Sửa via roster StudentSheet, Chuyển đi asks the date, paste, Excel/CSV import via PasteSheet preview, Đánh lại STT with confirm). New routes `/c/:id/book`, `/c/:id/stats`. Hôm nay / Xuất file / Người phụ trách / Cài đặt reuse the existing pages inside the shell.
- `db/actions.ts` `editCells(classId, edits, by)`: one transaction, returns a `RangeResult` so `undoRange` undoes a block. Writes to the counted buổi (closed S/C, main slot first) or the open main session; **a past school day with no session gets a closed main session** (filling the register after the fact counts, like paper); today gets an open one; Sunday/holiday/future skipped. Reasons/note/time kept when the kind (nghỉ/trễ) stays. Source `bulk`. Edited-cell dot = mark hlc later than the session's closedAt (no schema change).
- Grid letters: P = abs_ex, K = abs_unex, T = late (T keeps an existing late_ex, else late_unex). Shift+arrow / Shift+click grow the range; drag selects in edit mode only. Undo stack is per edit session (cleared by Xong). Totals count chốt buổi only, as in the report.
- Electron: default 1180×760; window.json gets `v: 2`; a state without it that equals 420×800 becomes 1180×760 once (position dropped so it re-centres). `minWidth 380` kept.
- Gotcha: undoing a fill of an empty past day leaves its (closed) session with everyone present: sessions can't be deleted through sync.
- Checked: tests (actions editCells, bookModel, selection, BookGrid view-only + edit-mode keyboard/drag, termStats), typecheck, build, slop_scan clean; screenshots 1280×800 light (edit mode, drag range), 1920×1080 dark (view, cell details), Thống kê 1280 dark, 940 px → phone UI. Not tried: real Electron window migration (needs a Windows build).
