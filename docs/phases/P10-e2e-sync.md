Status: CLAIMED 2026-12-03T11:46:14Z
Needs: P09
Touches: e2e/**, package.json (scripts, devDependencies), playwright.config.ts, docs/phases/P06-sync-roles.md (tick only)
Model: Sonnet 5.5 · medium — the behaviour exists; this phase proves it end to end with a script
Chain: no
Deploy: no · Screenshots: ≤3
Read: CLAUDE.md, docs/spec/data.md §4–6, docs/phases/P06-sync-roles.md (Log), src/sync/share.ts

## Do
- Playwright test (`@playwright/test`, system Chrome via `CHROME_PATH`, never download browsers) against `wrangler dev` (local D1, `cd worker && npx wrangler dev --local --port 8787`) and the app built with `VITE_API_BASE=http://localhost:8787` served by `vite preview`. Add `npm run e2e`.
- Three browser contexts = three phones: teacher creates a 45-student class (paste list) → shares it → creates invites → lớp trưởng and tổ trưởng 2 join with the codes.
- Same session: teacher marks 2 students, lớp trưởng marks 1, tổ trưởng 2 marks 2 in tổ 2 (and is refused for a tổ 3 student in the UI). Each context presses "Gửi ngay" once → all three show identical counts and seat states.
- Offline: `context.setOffline(true)` on lớp trưởng, mark 3 students, back online → teacher sees them after one sync.
- Revoke tổ trưởng → its next sync shows "Mất quyền truy cập lớp này" and its new marks never reach the teacher.
- Fix any bug found (small fixes in place; larger ones into docs/INBOX.md).
## Done when
- [ ] `npm run e2e` passes twice in a row; P06's first Done-when ticked [x] with a Log line
## Log
