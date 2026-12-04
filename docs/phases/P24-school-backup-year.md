Status: DONE
Needs: P22, P23
Touches: src/features/school/**, src/features/settings/**, src/db/backup.ts, src/db/actions.ts, src/constants/vi.ts
Model: Sonnet 5.5 · medium — local file features with clear formats
Chain: ok
Deploy: no · Screenshots: ≤2
Read: CLAUDE.md, docs/spec/v2.md §6 (M3 part) §7
## Do
- Gộp báo cáo trường from M3 files; backup/restore `.eduattend.json` (merge by hlc); Sang năm học mới (archive, copy roster, optional server delete).
## Done when
- [x] Merge test with 30 generated M3 files across khối 6–9 + one foreign .xlsx (listed as skipped)
- [x] Backup → wipe → restore gives identical data; restoring an older backup never overwrites newer marks
- [x] New-year flow leaves last year exportable and read-only
## Log
- Gộp trường: `src/features/school/{readMeta,schoolWorkbook,SchoolMerge}`; mỗi tuần một sheet, ô ngày = số vắng (P+K), cộng tuần/khối/trường là công thức; file không có `_ea_meta` hoặc trùng lớp cùng tuần vào danh sách bỏ qua. Đọc cả shared strings (file đã lưu lại bằng Excel).
- Sao lưu: `src/db/backup.ts` (không chứa token/cursor); khôi phục `mergeBackup` trong actions.ts, LWW theo hlc, lớp đang đồng bộ thì dòng thắng được đưa vào outbox.
- Năm mới: `LocalClass.yearClosed` (chỉ trên máy, không op); markStudent/markRange/editCells/setHoliday từ chối. Xoá server dùng DELETE /classes/:id rồi `detachFromServer`.
- Gotcha: chưa có UI ẩn thao tác điểm danh/nhãn "Năm cũ · chỉ xem" trên Home và màn điểm danh (ngoài Touches) — chuỗi `vi.school.year.closedTag` đã có sẵn. Chưa chụp màn hình 360px.
- `footerBlock` nhận thêm tham số `role` (mặc định GVCN).
