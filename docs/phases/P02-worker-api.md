Status: DONE
Needs: -
Touches: worker/**
Model: Sonnet 5.5 · high — auth, permission scoping and LWW/seq logic must be exact; tests define correctness
Chain: no
Deploy: no · Screenshots: 0
Read: CLAUDE.md, docs/spec/data.md (all), worker/schema.sql, src/types/attendance.ts, docs/spec/qr.md §1

## Do
- `worker/` as its own package: `wrangler` (latest 4.x), TypeScript, `@cloudflare/vitest-pool-workers` for tests. `wrangler.jsonc`: name `eduattend-api`, `main src/index.ts`, today's `compatibility_date`, `d1_databases: [{ binding: "DB", database_name: "eduattend" }]` (no id: auto-provisioned), `observability.enabled: true`.
- Tiny router (no framework or Hono — your choice, keep it small). CORS per data.md §5. JSON errors with Vietnamese `message`.
- Self-migration from `schema.sql` (bundle it as text) guarded by `meta.schema`, once per isolate.
- Endpoints in data.md §5, sync per §4 (one `db.batch()`, counters seq, LWW upserts, seen_ops, pull with LIMIT 500 + `more`), permissions per §6, code normalisation, hashed tokens/codes, in-memory per-IP limiter for `POST /classes`, `/join`, `/recover` (e.g. 20/min).
- Import shared types from `../src/types/attendance.ts` (path alias), map snake_case ⇄ camelCase in one file.
## Done when
- [x] Tests cover: create class → owner token works; invite → join as group → group can mark own tổ, rejected for another tổ; revoke → 401 next call; two devices write the same mark with different HLCs in either order → higher HLC wins; offline-old write arrives later → still delivered to a client whose cursor is past (seq, not hlc); seen opId ignored; device_taken 409; reset-device; recovery; DELETE class removes all rows; 41 ops → client must loop (server caps at 40)
- [x] `npx wrangler deploy --dry-run` succeeds
- [x] Each handler stays fast: no per-row queries inside loops outside the batch
## Log
- 22 tests in `worker/test/api.test.ts` (all Done-when cases + pagination >500, cross-class id hijack, CORS, rate limit, student scoping, /me). `wrangler deploy --dry-run` OK (40 KiB).
- Layout: `worker/src/{index,routes,http,auth,crypto,db,ops,pull,sync,classes,join,mapping,validate,ratelimit,types}.ts`. Tests use `@cloudflare/vitest-plugin` (the renamed pool-workers) + vitest 4; `worker/.npmrc` has `legacy-peer-deps=true` (npm 10 arborist crashes on its peer set otherwise, also in CI `npm ci`).
- Root `vite.config.ts`: added `test.include: ['src/**/*.test.{ts,tsx}']` so root vitest doesn't pick up worker tests.
- Decisions / gotchas for P06 (client):
  - >40 ops → 400 `too_many_ops` (nothing applied). Rejected ops come back in `rejected[]` and must be dropped from the outbox.
  - `by` on marks/groupsDone/closedBy is overwritten with the caller's member id; `mark.date` is derived from `sessionId`.
  - `students.device_pub/device_jkt` are server-owned: student ops never write them; `/join` and `reset-device` change them AND bump the row `hlc` to a server hlc (`ms.000.server`) when larger, so plain LWW picks them up. Pull gives `devicePub`/`deviceJkt`/`cardToken` to staff only; a student device only gets its own row (no keys), no marks (use `GET /me`), no members.
  - Group role may send `session` ops only with status `open` and only inserts (never updates) a session.
  - Pull cursor: if a table hits 500 rows the cursor stops one seq before the last row (that seq group is re-sent) and rows beyond it are dropped; loop while `more`. Pure pulls (no ops) write nothing.
  - `/classes` accepts the client's `cls.id` and student ids (must be 10-char Crockford base32, ≤300 students) so local session ids stay valid; optional `ownerName`. Recovery code is reusable (not consumed). `/join` for activation needs `devicePub` JWK (EC P-256); server computes the jkt itself. Failed bind releases the one-use code.
  - Join/recover/create rate limit: 20/min per IP, per isolate.
