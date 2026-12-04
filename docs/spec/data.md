# Data, sync and API

Source of truth for types: `src/types/attendance.ts`. Server schema: `worker/schema.sql`. Read docs/spec/notes.md for why it is shaped this way.

## 1. IDs and clocks
- IDs: 10-char Crockford base32 from `crypto.getRandomValues` (`newId()`), e.g. `K7M2Q9X4TB`. Session id = `${classId}:${yyyy-mm-dd}:${slot}` (deterministic, so two devices opening the same session agree without talking).
- Dates are local dates (`yyyy-mm-dd` from local time, never `toISOString().slice(0,10)`).
- **HLC** (hybrid logical clock) on every write: string `${ms.toString(36).padStart(9,'0')}.${counter.toString(36).padStart(3,'0')}.${deviceId}` → compares lexicographically. `tick()` for local writes; `receive(remote)` when pulling, so a phone with a wrong clock can't win forever. Implementation in `src/sync/hlc.ts` with unit tests (ordering, same-ms counter, receive from the future, tie broken by deviceId).

## 2. Local storage (Dexie / IndexedDB)
Database `eduattend`, version 1. Call `navigator.storage.persist()` once after onboarding.
| Store | Key | Indexes | Notes |
|---|---|---|---|
| `classes` | `id` | | `Class` + `myRole`, `token` (per-class bearer token), `cursor` (last server seq) |
| `students` | `id` | `classId`, `[classId+group]` | `Student` |
| `members` | `id` | `classId` | `Member` (only owner sees all) |
| `sessions` | `id` | `classId`, `[classId+date]` | `Session` |
| `marks` | `[sessionId+studentId]` | `sessionId`, `[classId+date]`, `studentId` | `Mark`; absence of a row = default |
| `outbox` | `opId` | `classId` | pending `Op`s, FIFO by `createdAt` |
| `meta` | `key` | | deviceId, hlc state, prefs, onboarding answers |

Rule: UI writes go through `src/db/actions.ts` (one function per user action: `setMark`, `closeSession`, `reopenSession`, `upsertStudent`, `moveSeat`, …). Each action writes the row with a fresh HLC **and** appends an Op to `outbox` in one Dexie transaction. Components never write tables directly.

## 3. Ops (client → server)
```ts
type Op =
  | { opId; kind: 'mark'; mark: Mark }                     // includes status 'present' to clear
  | { opId; kind: 'session'; session: Session }            // open/close/reopen, LWW by hlc
  | { opId; kind: 'student'; student: Student }            // create/update/archive, seat moves
  | { opId; kind: 'class'; cls: ClassSettingsPatch }       // owner only
```
`opId` = `crypto.randomUUID()`; there is no seen-opId table (dropped in schema v2, P16): every upsert is idempotent through its hlc guard, so replaying an op writes nothing.

## 4. Sync protocol — one round trip
`POST /api/classes/:classId/sync` with `{ cursor: number, ops: Op[] }` (≤ 40 ops; the client loops while the outbox has more).
Server, in **one `db.batch()`**:
1. `UPDATE counters SET v = v + 1 WHERE k = 'seq'` (gives this request one global seq; D1 serialises writes, so a reader never sees seq N+1 without N).
2. For each op the caller may perform (see §6), upsert with `seq = (SELECT v FROM counters WHERE k='seq')` and the LWW guard, e.g.
```sql
INSERT INTO marks (session_id, student_id, class_id, status, time, reason, by, source, hlc, seq)
VALUES (?,?,?,?,?,?,?,?,?,(SELECT v FROM counters WHERE k='seq'))
ON CONFLICT(session_id, student_id) DO UPDATE SET
  status=excluded.status, time=excluded.time, reason=excluded.reason, by=excluded.by,
  source=excluded.source, hlc=excluded.hlc, seq=excluded.seq
WHERE excluded.hlc > marks.hlc;
```
3. Then pull: rows of this class with `seq > cursor` from `students`, `members` (owner/class only; never token hashes), `sessions`, `marks`, and `classes` row, each `ORDER BY seq LIMIT 500`; response `{ cursor: maxSeqSeen, more: boolean, ... , rejected: [{opId, reason}] }`.
Client applies pulled rows with the same LWW rule (keep the row with the larger hlc), calls `hlc.receive` on each, deletes acknowledged ops from `outbox`, stores `cursor`, loops while `more`.

Triggers (product.md §8): start, foreground, `online`, 1.5 s after a local change (debounced), button. Errors: exponential backoff 2 s → 5 min; a 401/403 marks the class "Mất quyền truy cập" and stops syncing it.

Quota maths (worst realistic case 30 classes × 6 devices): ≈ 30×6×(4 opens + 10 debounced pushes) ≈ 2.5K requests/day ≪ 100K. Rows written ≈ marks changed + 1 counter per request ≪ 100K.

## 5. API (Worker, all JSON, prefix `/api`)
| Method, path | Auth | Body → Response |
|---|---|---|
| `GET /health` | — | `{ ok: true, version }` |
| `POST /classes` | — (rate-limited per IP in memory) | `{ cls, students[] }` → `{ classId, token, memberId, recoveryCode }` |
| `POST /recover` | — | `{ recoveryCode }` → new owner `{ classId, token, memberId }` |
| `POST /join` | — | `{ code, name }` → `{ classId, token, memberId, role }` + full snapshot (as sync pull with cursor 0) |
| `POST /classes/:id/sync` | any member | see §4 |
| `POST /classes/:id/invites` | owner | `{ role: 'owner'\|'class', label }` → `{ code, expiresAt }` (60 min, one use) |
| `GET /classes/:id/members` | owner | members without hashes, with `lastSeenAt` |
| `POST /classes/:id/members/:mid/revoke` | owner | sets `revoked_at` (immediate: every request checks it) |
| `DELETE /classes/:id` | owner | deletes every row of the class |

- Auth: `Authorization: Bearer <token>`; server stores `SHA-256(token)` hex only; tokens are 32 random bytes base64url. Codes (invite, recovery) are stored hashed too; compare after normalising (uppercase, strip `-`/spaces, map `I,L→1`, `O→0`, drop `U`).
- CORS: allow `https://harieedawwn.github.io`, `https://localhost` (Capacitor), `app://eduattend` (Electron), `http://localhost:5173` (dev). Preflight cached 1 day.
- Errors: `{ error: 'code', message: 'Vietnamese sentence for the UI' }` with 400/401/403/404/409/429.
- Keep each handler < 10 ms CPU: no bcrypt; SHA-256 via `crypto.subtle`.

## 6. Permission checks (server, every op)
- Member must exist, belong to the class, `revoked_at IS NULL`.
- `mark`: owner/class any student of the class.
- `session` close/reopen: owner/class.
- `student`, `class`: owner only. Seat moves: owner only.
- Reject (not error the whole batch): add to `rejected` and continue.

## 7. Migrations
The Worker applies `worker/schema.sql` statements idempotently on first request per isolate (guarded by `meta(k='schema')` version). No manual migration step in CI.

> 2.1: roles `group`/`student`, `groupsDone`/`groupDone`, activation, reset-device and `GET /me` were removed (docs/spec/v2.1-simplify.md). Schema 5 revokes old group/student members.
