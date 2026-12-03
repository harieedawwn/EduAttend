Status: CLAIMED 10:02Z
Needs: P01
Touches: src/features/onboarding/**, src/features/roster/**, src/features/home/**, src/db/actions.ts (roster actions only), src/lib/text.ts
Model: Sonnet 5.5 · medium — flows and parsing are fully specified; components exist
Chain: no
Deploy: no · Screenshots: ≤3
Read: CLAUDE.md, docs/spec/product.md §1, §4 (search), §5 screens 2–3, docs/spec/excel.md §3, docs/DESIGN.md (OnboardingStep). Skills: art-direction, web-ui-multidevice.

## Do
- Onboarding steps exactly as product.md §5.2 (owner path fully local; officer/student paths show the code field and call a `join()` stub that P06 implements — show `vi.errors.network` offline).
- Class setup: name, tổ count, per-tổ entry with "Dán danh sách" sheet and "Chọn file Excel" (excel.md §3 parser in `src/lib/roster-parse.ts` with tests: numbering, tabs, headers, ALL CAPS, blank lines, 45 names), role tags (max 2 lớp trưởng, 1 tổ trưởng per tổ), default seat layout (tổ N = dãy N, roster order, `seatsPerDesk` 2).
- `src/lib/text.ts`: `fold()` accent-insensitive with explicit đ/Đ → d (tests: "tuan"→Tuấn, "duc"→Đức, "nguyen"→Nguyễn), `shortName()` (given name; last two words when duplicated; tests), `titleCaseVi()`.
- "Dùng lớp mẫu để thử": 36 believable Vietnamese names, 4 tổ, flagged `sample`.
- Home: one-class users skip Home into the session route; many-class users see class cards (vi.session.homeCard). Roster screen: add/edit/archive students, change tổ.
## Done when
- [ ] Fresh install → owner path → paste 45 names into 4 tổ → Hoàn tất lands on the (P05 placeholder) session route in < 1 minute of tapping
- [ ] Parser and text tests pass; works at 360 px and in dark theme; slop_scan clean
## Log
