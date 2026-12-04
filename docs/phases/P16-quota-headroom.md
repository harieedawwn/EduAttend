Status: CLAIMED 2026-12-04T05:36Z
Needs: P15
Touches: worker/src/sync.ts, worker/src/ops.ts, worker/src/pull.ts, worker/test/**, src/db/actions.ts (scan close only)
Model: Sonnet 5.5 · high — changes the write path of the sync protocol; must stay idempotent
Chain: no
Deploy: yes ([deploy]) · Screenshots: 0
Read: CLAUDE.md, docs/spec/data.md §4, worker/test/quota.test.ts

## Why
Measured on 2026-12-03 (worker/test/quota.test.ts, one class, one school day, two buổi): the Free-plan limit that binds first is **D1 rows written (100,000/day)**. Tap mode 74 rows/day (≈ 1,350 classes), group mode 150 (≈ 660), scan mode 484 (≈ 200). Scan mode also grows storage ~4–5 MB per class per year (500 MB per database on Free).
## Do
- Stop writing `seen_ops` for ops that are already idempotent (mark, session, groupDone, student, class upserts are LWW on hlc: replaying them writes nothing). Keep the table only if some op isn't idempotent; otherwise drop it in a schema migration. Expected: −35–40 % rows written.
- Scan mode compaction: when a scan session is closed, every student without an explicit absence is present; delete that session's explicit `present` rows server-side in the same batch (and mark the session `compacted: true` in its row so readers treat missing = present for closed scan sessions). Clients apply the same rule.
- Re-run `quota.test.ts`, update its thresholds to the new numbers, and write the before/after into this Log and docs/spec/notes.md.
## Done when
- [ ] Rows written per day: tap ≤ 50, group ≤ 100, scan ≤ 330 (quota test asserts it); all worker and e2e tests pass
## Log
