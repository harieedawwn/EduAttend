Status: CLAIMED 2026-12-04T07:55:46Z
Needs: P20
Touches: src/features/checkin/**, src/features/report/copyText.ts, src/features/report/copyText.test.ts, src/db/actions.ts, src/constants/vi.ts
Model: Sonnet 5.5 · medium — spec is precise; batch writes go through existing actions
Chain: ok
Deploy: yes ([release] 2.0.0-beta: bump version + CHANGELOG) · Screenshots: ≤3
Read: CLAUDE.md, docs/spec/v2.md §2 §4.3
## Do
- Mark sheet: reason chips (multi-select, two sets), note field; "Nghỉ nhiều ngày" range (skip Sundays/holidays, one batch, one undo); "Ngày nghỉ toàn lớp" from the day header; slot defaults (Sáng/Chiều for GVCN classes, Tiết under "Thêm buổi").
- Copy text: reasons joined by ", "; new "Báo cáo tuần".
## Done when
- [ ] Tests: range of 5 school days over a weekend writes the right marks; undo removes all; holiday day never shows "Chưa điểm danh"
- [ ] Copy-text tests for buổi + tuần with multi reasons and a 60-char note
- [ ] APK/EXE/web built by the release workflow
## Log
