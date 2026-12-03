# Bugs found in 1.0.0 (external tester, 2026-12-03) and the decided fix

Numbers match the tester's report. "→" = the behaviour we want. P11 fixes all of these unless marked otherwise.

## Critical
1. Android hangs on the system splash (`launchAutoHide:false`, nobody called `SplashScreen.hide()`). **Fixed in 1.0.1** (`src/platform/nativeSplash.ts`).
2. After "Chốt buổi" owner/lớp trưởng can still change marks silently. → Tapping a student in a closed session shows the toast `vi.session.lockedToast` for every role; editing needs `Mở lại`. Reopen + edit + close again records who changed what (already stored in `by`).
3. Report/Excel lose a closed afternoon session when the morning is also used; no UI to set the main session. → Settings gets "Buổi chính" (Sáng/Chiều). Per day the register counts ONE buổi: the main-slot session if it was closed, otherwise the other closed S/C session that day. Tiết sessions never count toward Sheet 1/45-buổi but appear in history and Sheet 2. Sheet 1 and Sheet 2 must agree (Sheet 2 has a `Buổi` column). Test: S+C same day, only C, only S, tiết only.
4. Server-rejected ops are deleted from the outbox silently; names > 100 chars are rejected by the Worker. → Client limits names to 100 chars (maxLength + trim + paste parser truncates with a visible note), class name 40. Engine reads `rejected`: those ops move to a `failedOps` store, StatusPill shows `vi.sync.failed(n)` ("1 thay đổi không gửi được"), tapping it lists them with "Thử lại" / "Bỏ". `POST /classes` validation errors show the server's Vietnamese message instead of failing silently.

## High
5. Seat map with 6 tổ clips Tổ 1 off the left edge on phones. → `justify-content: safe center` (fallback `start` when overflowing) and horizontal scroll that starts at Tổ 1; with ≥ 5 tổ on < 520 px, columns are 72 px min and the board bar stays centred over the visible area.
6. "Theo tổ" overflows horizontally with long names. → `.grps { grid-template-columns: minmax(0,1fr) }`, names ellipsis.
7. Scanner stuck on "Đang mở camera…". → 8 s timeout + any error → message with `Thử lại`, the manual list stays usable the whole time.
8. Student card countdown frozen. → 1 s ticker (only while visible).
9. Printing cards rotates all tokens before saving and opens the share sheet once per page. → Render all pages first; Android: one `Share.share({ files: [...] })`; web/Electron: one `.zip` (fflate) of the PNG pages; rotate tokens only after the save/share resolved; cancel → nothing changes.
10. With any class on the device there is no way to enter an invite/activation/recovery code. → Home menu (and the empty state) gets "Vào lớp bằng mã" leading to the code step; class settings get "Xoá lớp khỏi máy này" (local only, distinct from owner's server delete).
11. A student activating a second class overwrites the first class's key. → Keys stored per class (`meta.studentKey:<classId>`), migrate the old single key to the class it belongs to.

## Medium
12. "Sắp chỗ" across tổ columns doesn't change the student's tổ. → Moving into another tổ's column changes `group` too, toast "Chuyển sang Tổ 5".
13. Group mode lets "Duyệt và chốt" close with unfinished tổ and keeps the "chưa xong" badges. → Confirm sheet "Tổ 1, Tổ 3 chưa xong. Vẫn chốt?" [Vẫn chốt] [Chờ thêm]; after closing, the per-tổ badges disappear.
14. Copy text says "Đủ lớp." even with late students. → "Đủ lớp." only when nobody is absent or late.
15. Session date frozen at mount (overnight). → Recompute on `visibilitychange`/focus and every minute; an open screen for yesterday shows a toast and switches to today.
16. Home card wrong for scan mode (unscanned counted present) and ignores the afternoon. → Use the same "count the main buổi" rule as #3; scan mode counts only explicit present/late.
17. Excel export with 0 closed sessions downloads an empty file; month picker only offers months with data. → Button disabled with the empty-state line; picker lists the 12 months of the school year up to now.
18. Android back button ignores open sheets. → `App.addListener('backButton')`: close the top sheet → else go back in history → else on Home minimize (`App.minimizeApp()`), never exit mid-session.

## Low
19. "Lớp Lớp 5A" on cards → strip a leading "Lớp " from the class name when composing.
20. Wrong pronoun in the "print cards for the whole class" dialog → plural wording.
21. Duplicate empty-state sentence on /report → show once.
22. Two identical full names both show the given name → `shortName` falls back to middle + given, then adds `(2)`.
23. Paste parser lower-cases strings like `@SUM(1,1)` → only title-case when the line is letters/spaces; keep other text as typed.
24. Unknown routes fall back to Home without changing the URL; onboarding flashes an empty `<main>` between steps → redirect to `/`; keep the previous step mounted until the next renders.

## Also
- CORS: allow `http://localhost:*` and `http://127.0.0.1:*` (dev/test only) in the Worker so local testing works.
