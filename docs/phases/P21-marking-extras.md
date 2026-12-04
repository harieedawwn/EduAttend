Status: DONE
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
- [x] Tests: range of 5 school days over a weekend writes the right marks; undo removes all; holiday day never shows "Chưa điểm danh"
- [x] Copy-text tests for buổi + tuần with multi reasons and a 60-char note
- [ ] APK/EXE/web built by the release workflow
## Log
- 2026-12-04: markRange/undoRange (actions.ts), lib/schoolDays.ts, ReasonChips, RangeSheet, DayMenu (⋯ ở đầu màn hình: Báo cáo tuần, Nghỉ cả lớp), SlotSheet theo số lớp, weekReportText, todayLine hiện "Ngày nghỉ toàn lớp". Version 2.0.0-beta.1.
- Quyết định lệch spec: (1) chọn "lý do nghỉ cả lớp" (Lễ/Tết/Thời tiết/Khác) CHƯA lưu được vì Session chưa có trường văn bản (cần sửa types + worker, ngoài Touches) — hiện chỉ có xác nhận; (2) không có cài đặt "1 lớp (GVCN)" nên dùng số lớp trên máy: 1 lớp → Sáng/Chiều + "Thêm buổi", nhiều lớp → Tiết trước; (3) undo "Nghỉ nhiều ngày" đưa mỗi ngày về mark cũ hoặc `present` (không xoá dòng, để đồng bộ được); (4) bấm chip/ghi chú xong mới bấm trạng thái (chạm trạng thái là ghi), nên chip nằm dưới nút trạng thái nhưng áp dụng khi chạm.
- Gotcha: e2e/helpers.ts createClass đã lệch với onboarding hiện tại (không còn bước "Giáo viên", không còn sheet mã khôi phục cho lớp local) — e2e chưa chạy lại, cần sửa ở P25.
- Chụp 360px: sheet chấm + nghỉ nhiều ngày + ngày nghỉ; đã sửa ô ngày bị tràn.
