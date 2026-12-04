Status: CLAIMED 2026-12-04T16:28:11Z
Needs: P25
Touches: worker/**
Model: Sonnet 5.5 · medium — server deletion + one migration, covered by worker tests
Chain: no
Deploy: no · Screenshots: 0
Read: CLAUDE.md, docs/spec/v2.1-simplify.md
## Do
- Worker side of v2.1-simplify.md (§Removed 1–2 and §Old data): roles only owner/class for new invites; remove activation, student card endpoints and student-only branches (pull, sync, keys, classes); remove `groupDone` ops and `group` role permissions in ops.ts; `mode` no longer validated/used.
- Migration in db.ts (follow the existing schema-version pattern, bump schema version): revoke active 'group'/'student' members (set revoked_at + seq so clients learn it), delete their unused codes, DROP TABLE groups_done. Keep the members.role CHECK as is if changing it needs a table rebuild (note in Log).
- Old clients sending removed ops/endpoints get 4xx with the existing error shape, never 500.
- Update quota test (`worker/test/quota.test.ts`): drop group/scan scenarios.
## Done when
- [ ] Worker tests green; new test: DB with group+student members → after migration both revoked, owner/class untouched, groups_done gone
- [ ] `grep -rnE "group'|student'|groupDone|groups_done|activation|device_pub|card_token" worker/src` only hits the migration and comments
## Log
