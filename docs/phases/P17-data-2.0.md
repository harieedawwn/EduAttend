Status: CLAIMED 2026-12-04T05:45Z
Needs: P16
Touches: src/types/**, src/db/**, src/sync/**, worker/src/**, worker/schema.sql, worker/test/**, src/features/report/ReportPage.tsx, src/features/report/stats.ts
Model: Sonnet 5.5 · high — schema migration on live data with 1.1 clients still syncing; compat mistakes lose data
Chain: no
Deploy: yes ([deploy]) · Screenshots: 0
Read: CLAUDE.md, docs/spec/v2.md §2, docs/spec/data.md §2–§4 §7
## Do
- Add the 2.0 fields of v2.md §2 (types, Dexie version bump with upgrade, worker schema migration in the self-migrating schema, mapping both ways). Unknown/optional fields must round-trip through the server.
- Reason compat: read legacy `reason`, write `reasons` + first item as `reason`.
- `enrolledAt`/`archivedAt`: backfill enrolledAt = class created date; archiving a student asks a date (default today) in actions.ts; month/term queries use the §2 rule. Replace the `!s.archived` filter in ReportPage with it.
- Session `holiday` status in actions (`setHoliday(classId, date)`), excluded from counts in stats.ts.
- ClassSettings: sem2Start, yearEnd, new schoolYearStart default; view 'map' → 'list'. App settings: fontScale, school header object (Dexie `meta` or existing settings store).
- No UI beyond what is needed to keep the app compiling (UI comes in P19–P24).
## Done when
- [ ] A 1.1 client (simulate with the old op shapes in worker tests) and a 2.0 client sync the same class without losing fields either way
- [ ] Test: student archived on 2026-12-10 still appears in the November register and in December up to the 9th
- [ ] Holiday sessions are excluded from buổi counts and rates (test)
- [ ] npm test, worker tests, typecheck pass
## Log
