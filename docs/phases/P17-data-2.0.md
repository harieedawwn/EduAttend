Status: DONE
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
- [x] A 1.1 client (simulate with the old op shapes in worker tests) and a 2.0 client sync the same class without losing fields either way
- [x] Test: student archived on 2026-12-10 still appears in the November register and in December up to the 9th
- [x] Holiday sessions are excluded from buổi counts and rates (test)
- [x] npm test, worker tests, typecheck pass
## Log
- Worker schema 3 (self-migrating, `migrate()` exported): `students.enrolled_at/archived_at`, `marks.reasons/note` added via `pragma_table_info` check; `sessions` lost its `CHECK (status IN ('open','closed'))` (needed for `holiday`) by rename-aside → schema.sql → copy back (seq kept, re-runnable after a crash; version stamp written last). Tests: worker/test/v2.test.ts (1.1 and 2.0 op shapes both ways), worker/test/migrate.test.ts (schema 2 → 3, half-finished run). Quota unchanged (46/94/300 rows).
- 1.1 compat: student upsert keeps `enrolled_at`/`archived_at` when a 1.1 client rewrites the row (COALESCE; unarchive clears archived_at). Marks are whole-row LWW, so a newer 1.1 write drops old `reasons`/`note` (intended). Wire `reason` = legacy mirror of `reasons[0]` (`suc_khoe`→`om`, `gia_dinh`→`gia_dinh`, everything else→`khac`).
- Client: `View` type is `'list'|'group'|'map'`; `'map'` is legacy, never written (createClass/applyRemote/Dexie v3 upgrade normalise it via `lib/settings.ts`), left in the union only so the pre-P19 seat-map UI still compiles. P19 should delete the map code and the `'map'` member.
- `lib/enrolment.ts` (`inPeriod`, `enrolledOf`, `archivedOf`): defaults are computed at read time so devices agree without writing ops; legacy archived rows use the day of their hlc. `monthStats` now takes the WHOLE roster and filters itself; `ReportPage` passes all students (was `!archived`), the workbook detail sheet also uses all.
- `setHoliday(classId, date)` writes a `holiday` session on the main slot; `countedSessions` drops every date that has a holiday session; `reopenSession` turns it back into open; `markStudent` is locked for any non-open session.
- `archiveStudent(id, archived, date = today)` takes the date (no UI asks it yet: P19/P24 add the date picker). `setMark` accepts `reasons`/`note`; a lone legacy `reason` is lifted to `reasons`.
- App settings: `src/db/appSettings.ts` (`getFontScale`/`setFontScale`, `getSchool`/`setSchool`, Dexie `meta`, not synced); no UI yet (P20 Chữ lớn, P23 print header). Not done on purpose (UI phases): chip labels in vi.ts (P21), `desksPerColumn`/seat stay untouched.
