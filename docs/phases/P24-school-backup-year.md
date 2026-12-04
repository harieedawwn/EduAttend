Status: CLAIMED 2026-12-04T08:18Z
Needs: P22, P23
Touches: src/features/school/**, src/features/settings/**, src/db/backup.ts, src/db/actions.ts, src/constants/vi.ts
Model: Sonnet 5.5 · medium — local file features with clear formats
Chain: ok
Deploy: no · Screenshots: ≤2
Read: CLAUDE.md, docs/spec/v2.md §6 (M3 part) §7
## Do
- Gộp báo cáo trường from M3 files; backup/restore `.eduattend.json` (merge by hlc); Sang năm học mới (archive, copy roster, optional server delete).
## Done when
- [ ] Merge test with 30 generated M3 files across khối 6–9 + one foreign .xlsx (listed as skipped)
- [ ] Backup → wipe → restore gives identical data; restoring an older backup never overwrites newer marks
- [ ] New-year flow leaves last year exportable and read-only
## Log
