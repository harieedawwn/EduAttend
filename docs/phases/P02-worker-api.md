Status: CLAIMED 2026-12-03T08:36:16Z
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
- [ ] Tests cover: create class → owner token works; invite → join as group → group can mark own tổ, rejected for another tổ; revoke → 401 next call; two devices write the same mark with different HLCs in either order → higher HLC wins; offline-old write arrives later → still delivered to a client whose cursor is past (seq, not hlc); seen opId ignored; device_taken 409; reset-device; recovery; DELETE class removes all rows; 41 ops → client must loop (server caps at 40)
- [ ] `npx wrangler deploy --dry-run` succeeds
- [ ] Each handler stays fast: no per-row queries inside loops outside the batch
## Log
