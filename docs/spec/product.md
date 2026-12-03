# Product spec — EduAttend 1.0.0

Attendance for Vietnamese schools. Core promise: a teacher takes attendance for 45 students in under 10 seconds (default everyone present, tap only the exceptions), works with no internet, and the monthly register comes out as a printable Excel file. All UI text comes from `src/constants/vi.ts`.

## 1. People and roles
| Role (code) | Who | Can |
|---|---|---|
| `owner` | Giáo viên (GVCN or GV bộ môn) | everything in their classes: roster, seats, sessions, close/reopen, invites, revoke, reports, delete class |
| `class` | Lớp trưởng, lớp phó ("Quản lý cả lớp") | mark any student, close/reopen a session, see reports |
| `group` | Tổ trưởng ("Quản lý Tổ N") | mark students of their own tổ only, press "Xong tổ N"; cannot close |
| `student` | Học sinh (only when the class uses QR) | show their own rotating QR card; see their own attendance for the last 30 days |

Nobody makes an account. A device gets a token by: creating a class (owner), redeeming an invite code (class/group/owner-on-another-device), or an activation code (student). Without Cloudflare configured, the app is a single-device local notebook (owner only) and hides everything about sharing.

## 2. Attendance model
- **Session (buổi)** = class + date + slot. Slot: `S` (sáng), `C` (chiều), or `T1`…`T10` (tiết, for GV bộ môn). Default slot from the clock (before 12:00 → `S`). Main session of the day = `S` unless the class setting says `C`.
- **Mark** per student per session, one of: `present` (explicit), `late_ex` (trễ có phép), `late_unex` (trễ không phép), `abs_ex` (nghỉ có phép, "P"), `abs_unex` (nghỉ không phép, "K"). Late records arrival time `HH:mm` automatically. Optional reason: `Ốm`, `Việc gia đình`, `Lý do khác`.
- **Default**: in `tap` and `group` modes a student with no mark is present. In `scan` mode a student with no mark is "chưa quét" until scanned (scan = explicit `present`).
- Late students count as present in "sĩ số". Absent = `abs_*`.
- **Close (chốt)**: owner or `class` closes; session shows the stamp "Đã chốt 07:20". Marks can still be edited after closing by owner/`class` (edits are logged with who and when); the stamp stays.

## 3. Modes (class setting, switchable any time)
1. **Chạm nhanh** (`tap`, default): everyone present; tap a seat or row → sheet → choose.
2. **Tổ trưởng báo cáo** (`group`): each tổ trưởng marks their tổ on their own phone and taps "Xong tổ N". The lớp trưởng/GV sees per-tổ progress ("Tổ 2 xong lúc 07:05", "Tổ 3 chưa xong") on the review screen (auto-refresh every 10 s while open) and taps "Duyệt và chốt".
3. **Quét mã** (`scan`): the scanner (owner/class/group) points the camera at students' QR (phone card or printed card). Each valid scan marks `present` with a scan sound + the student's name shown large for 1.2 s. The list under the camera lets the scanner tap students without a card. On close, unscanned students → sheet "Còn N bạn chưa quét" with [Đánh dấu nghỉ không phép] [Đánh dấu có mặt] [Xem từng bạn]. Details: docs/spec/qr.md.

## 4. Views
- **Sơ đồ bàn**: "Bảng" bar on top, desks in a grid (dãy = columns, bàn = rows), 2 seats per desk by default (setting 1–4). On screens < 520 px the seats of a desk stack vertically inside the desk card; wider screens place them side by side. Seat shows the short name (given name; if duplicated in class, last two words: "Khánh Linh") and, when marked, a second line: `Trễ 07:18`, `Nghỉ P`, `Nghỉ K`. Orange dot = needs attention (§7). Default layout: tổ N = dãy N, students fill desks in roster order. Edit layout: "Sắp chỗ" mode → tap a student, tap another seat → swap (no drag; works on every phone).
- **Theo tổ**: list grouped by tổ, header "Tổ 2 · 9/10" (count right), rows 52 px: full name, status chip right.
- Search (both views): field at the top of the list, accent-insensitive (`tuan` → Tuấn, `duc` → Đức; `đ/Đ` mapped to `d` explicitly), filters as you type, results tap the same sheet.

## 5. Screens
1. **Splash** (cold start only, ≤ 1.2 s, tap to skip): the icon mark builds itself, then hands over. Spec in docs/DESIGN.md#splash.
2. **Onboarding** — one question per screen, choosing advances, back arrow, progress dots:
   1. `Bạn là ai?` → Giáo viên | Ban cán sự | Học sinh
      - Ban cán sự → invite code field (6 chars, auto-uppercase, accepts with/without dash, ignores I/L/O/U confusion by mapping I,L→1, O→0) → joined class.
      - Học sinh → activation code → creates device key → QR card screen.
   2. `Bạn phụ trách mấy lớp?` → 1 lớp | Nhiều lớp. One class hides the class switcher and opens straight into today's session; many shows class cards on Home.
   3. `Cách điểm danh chính` → Chạm nhanh | Tổ trưởng báo cáo | Quét mã học sinh (Chạm nhanh preselected).
   4. `Kiểu hiển thị lớp` → Sơ đồ bàn | Theo tổ.
   5. `Cấp học` → Tiểu học | THCS, THPT | Khác (THCS, THPT preselected; controls the 45-buổi warning).
   6. `Thiết lập lớp` → class name (e.g. 10A1) → number of tổ (2–6 chips) → per tổ: names (one field per line, plus "Dán danh sách" which splits pasted text by lines/tabs/semicolons, strips numbering like "1." or "01 -", trims, title-cases ALL-CAPS names) and "Chọn file Excel" (first text column) → tag one Lớp trưởng (max 2) and one Tổ trưởng per tổ (tap the chip next to a name) → "Hoàn tất".
   - A text button on step 6: "Dùng lớp mẫu để thử" loads a 36-student sample class 10A1 (deletable later).
3. **Home** (many classes): class cards "10A1 — Sáng nay: 42/45, đã chốt 07:20" / "Chưa điểm danh"; tap → session. One class: Home is the session.
4. **Session**: header (class, "Sáng thứ Năm, 03/12", slot picker, count `42/45 có mặt`, stamp), view switch, search, map/list, footer primary `Chốt buổi` (or `Duyệt và chốt` in group mode, `Xong tổ 2` for tổ trưởng, `Quét mã` + `Chốt buổi` in scan mode). After close: `Sao chép báo cáo` primary + `Mở lại` text button.
5. **Mark sheet** (bottom sheet): name, "Tổ 2, bàn 3", current status chip; reason chips; "Đi trễ lúc 07:18" → [Có phép] [Không phép]; "Nghỉ học" → [Có phép] [Không phép]; [Có mặt] when marked. Choosing applies immediately, closes the sheet, shows toast "Nghỉ không phép: Trần Anh Đức" with `Hoàn tác` for 3.5 s. Reference: docs/preview/index.html.
6. **Report**: month picker; per-student table (P, K, Trễ, year-to-date nghỉ) with warning colours; "Xuất Excel" (docs/spec/excel.md); history list of sessions with who closed them; tap a session → read-only session view.
7. **Người phụ trách** (owner): members list (name, role, device count, last seen), `Tạo mã mời` → role picker (Quản lý cả lớp / Quản lý Tổ N / Giáo viên — máy khác) → shows code `7K4-M9P` large + QR + `Sao chép` + expiry countdown; `Thu hồi` per member (confirm sheet).
8. **Học sinh & thẻ** (owner, scan mode): per student: activation state (Chưa kích hoạt / Đã kích hoạt), `Tạo mã kích hoạt` (bulk for all not activated → copyable list "Tên — mã"), `Đổi máy`, `In thẻ QR` (PNG pages, 8 cards per A4).
9. **Student card**: big QR (refresh 15 s, thin progress ring), name, class, "Hôm nay: Có mặt lúc 07:02" when known; screen kept awake (Wake Lock API when available).
10. **Settings**: âm thanh (on/off, gỗ trầm/gỗ mộc), rung (Android), giao diện (theo máy/sáng/tối), cấp học, buổi chính (sáng/chiều), số chỗ mỗi bàn, năm học bắt đầu (default 01/09), đồng bộ status + "Đồng bộ ngay", phiên bản + "Kiểm tra cập nhật" (also automatic), tải app (APK/EXE links), xoá lớp.

## 6. Reports text (Copy)
```
10A1, sáng 03/12/2026
Có mặt: 42/45
Nghỉ có phép (1): Hồ Bảo Ngọc (Ốm)
Nghỉ không phép (2): Trần Anh Đức, Lê Văn Bình
Đi trễ (1): Bùi Quang Minh 07:18 (không phép)
```
Lines with zero count are omitted. A fully present class: `Có mặt: 45/45. Đủ lớp.`

## 7. Attention signals (computed on device, no AI)
Orange dot next to a name + one line in the sheet when, counted over closed main sessions:
- `abs_unex` in the last 2 sessions in a row → "Vắng không phép 2 buổi liền"
- 3 or more late marks in the current ISO week → "Đi trễ 3 lần tuần này"
- THCS/THPT only: year-to-date absences ≥ 35 → "Đã nghỉ 38/45 buổi" (≥ 45 red).

## 8. Offline and sync behaviour (details: docs/spec/data.md)
- Every tap writes IndexedDB first, then queues an op. The status pill in the header: nothing when synced; "Chờ có mạng" (grey dot) when offline with pending changes; "Đang gửi…" briefly. Never block a tap on the network.
- Sync runs on: app start, back to foreground, `online` event, 1.5 s after the last local change, "Đồng bộ ngay", and every 10 s only while a group-mode review screen or scan screen is open.

## 9. Not in 1.0.0
Face recognition (dropped), voice roll call, parent accounts, timetable import, Google Play listing (the AAB is built and ready), iOS native app (iPhone users use the web app and can "Add to Home Screen").
