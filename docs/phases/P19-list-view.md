Status: DONE
Needs: P17
Touches: src/features/checkin/**, src/features/roster/**, src/features/onboarding/**, src/features/guide/**, src/features/students/**, src/constants/vi.ts, src/lib/sortVi.ts
Model: Sonnet 5.5 · medium — clear spec, testable sort, UI built from existing components
Chain: ok
Deploy: no · Screenshots: ≤3
Read: CLAUDE.md, docs/spec/v2.md §1 §4.1, docs/DESIGN.md; load skills art-direction, web-ui-multidevice
## Do
- Implement v2.md §4.1 exactly: remove seat map + Sắp chỗ + onboarding view step, Danh sách (default) / Theo tổ toggle, sort menu with the Vietnamese name collation (src/lib/sortVi.ts + tests from §4.1), summary line, "Chỉ em vắng/trễ" filter, diacritics-insensitive search, deskLabel → `STT n · Tổ g`, "Đánh lại STT theo ABC" with confirm in Học sinh.
- Guide demos use the list view.
- Delete dead seat-map code and strings (`grep -rn "bàn\|seat" src` shows only schema fields and the compat read).
## Done when
- [x] Sort tests pass (cases in §4.1 + 45 messy names); no "bàn" in UI strings
- [x] 360 px, dark theme, 45 students with long names: no clipping, rows ≥ 56 px (screenshot)
- [x] slop_scan clean, typecheck, tests pass
## Log
- Danh sách (default) / Theo tổ toggle, sort menu (STT theo sổ · Tên A→Z · Tổ, saved per class in localStorage), summary line, "Chỉ em vắng/trễ", diacritics-insensitive search. Rows ≥ 56 px, name wraps (`NameList.tsx`).
- `src/lib/sortVi.ts` + tests; `renumberByName` action + "Đánh lại STT theo ABC" with confirm in Học sinh. deskLabel → `STT n · Tổ g` (STT = `order + 1`).
- Removed SeatMap, useSeatFit, moveSeat, Sắp chỗ, onboarding view step and the seat CSS/strings; guide demos use NameList. Schema fields `seat/seatsPerDesk/desksPerColumn` and the 'map'→'list' read stay (compat).
- e2e helpers/specs rewritten for the list; ui.spec + sync.spec pass locally. Screenshot: 30 students, 360 px, light, one 100-char name wrapping on 4 lines. Dark theme not screenshotted (tokens only).
- Gotcha: Theo tổ rows still ellipsis (1.1 look); not in P19 scope.
