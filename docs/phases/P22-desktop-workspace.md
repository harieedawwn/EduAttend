Status: CLAIMED 2026-12-04 08:08 UTC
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
- [ ] Keyboard flow works: arrows, P/K/T, Delete, drag-select + letter, Undo, Xong
- [ ] Clicking in view-only mode never changes data (test)
- [ ] Screenshots at 1280×800 and 1920×1080, light + dark; below 960 px the phone UI shows
## Log
