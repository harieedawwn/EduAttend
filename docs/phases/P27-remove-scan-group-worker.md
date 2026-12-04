Status: DONE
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
- [x] Worker tests green; new test: DB with group+student members → after migration both revoked, owner/class untouched, groups_done gone
- [x] `grep -rnE "group'|student'|groupDone|groups_done|activation|device_pub|card_token" worker/src` only hits the migration and comments
## Log
- Worker: roles owner/class only; removed activation, reset-device, GET /me, groupDone op, group/student branches in pull/sync/keys/join/auth; `mode` no longer validated (sessions.mode is written as 'tap'); students' cardToken ignored.
- Migration (schema 5, db.ts `retireRemovedRoles`): revokes active group/student members with a new seq, deletes their unused codes + any activation codes, schema.sql drops groups_done. members.role CHECK kept (table rebuild); device_*/card_token/grp/student_id columns stay unused.
- Gotchas: pull still returns `groupsDone: []` because the client SyncResponse type requires it until P28 drops it (remove then). Remaining grep hits are only the student-roster op/`bad_student` (not the role), the migration and its comment. Old invite role 'group'/'student' → 400; activation/me/reset-device → 404 (no route). Quota test now tap only (written 46 ≤ 50). Worker tests 36 green.
