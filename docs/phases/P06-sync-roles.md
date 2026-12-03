Status: CLAIMED 2026-12-03T11:08Z
Needs: P02, P05
Touches: src/sync/**, src/features/people/**, src/features/onboarding/join.ts, src/db/actions.ts (apply-remote), src/app/statusbar/**
Model: Sonnet 5.5 · high — offline queue, cursors and conflict edges are where silent data loss hides
Chain: no
Deploy: yes ([deploy] after the user has set the Cloudflare secrets; otherwise note it in the report) · Screenshots: ≤2
Read: CLAUDE.md, docs/spec/data.md (all), docs/spec/product.md §1, §3 (mode 2), §5 screens 7, §8

## Do
- Sync client per data.md §4: outbox chunks of 40, loop on `more`, apply remote with LWW, `hlc.receive`, triggers and backoff, 401/403 handling, StatusPill states.
- Class creation on the server when `VITE_API_BASE` is set: after onboarding (or later from Settings "Bật chia sẻ lớp") → `POST /classes`, show the recovery code once (people.recoveryTitle) with copy.
- Join flow for Ban cán sự (invite) and recover flow; member scope enforced in the UI (tổ trưởng sees only their tổ).
- Người phụ trách screen: members, invite with role picker → big code + QR (`uqr`) + copy + countdown, revoke with confirm.
- Group-mode review polling (10 s, only while open).
- Integration test: two in-memory clients against the worker test harness (or mocked fetch) marking the same session offline, then syncing → identical state.
## Done when
- [ ] Teacher phone + lớp trưởng phone + tổ trưởng phone (three browser profiles is fine): marks converge within one sync; revoke stops the revoked device; airplane-mode edits arrive after reconnect
- [ ] No network call blocks any tap; the app works with `VITE_API_BASE` empty (sharing UI hidden)
## Log
