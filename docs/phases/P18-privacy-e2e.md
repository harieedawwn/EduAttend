Status: DONE
Needs: P17
Touches: src/crypto/**, src/sync/**, src/db/**, src/features/onboarding/**, src/features/people/**, src/features/settings/**, worker/src/**, worker/schema.sql, worker/test/**, src/constants/vi.ts
Model: Opus 5.5 · high — key management and a live migration; a mistake makes classes unreadable
Chain: no
Deploy: yes ([deploy]) · Screenshots: ≤2
Read: CLAUDE.md, docs/spec/v2.md §3, docs/spec/data.md §4–§6, docs/spec/qr.md (key storage part)
## Do
- Implement v2.md §3: class key, field encryption at the sync boundary (Dexie keeps plaintext on the device; ops carry ciphertext), wrapped keys per invite/recovery code (PBKDF2 600k), join flow unwraps, owner migration of 1.1 classes, 426 for pre-2.0 clients on encrypted classes.
- Settings → "Dữ liệu" page (3 lines on what is stored where + copyable parent notice); keep "Sao lưu/Khôi phục/Sang năm học mới" buttons as placeholders wired in P24.
- Show the recovery-code warning once (v2.md §3 last bullet).
## Done when
- [x] Worker DB after a full e2e test contains no plaintext student/member names, reasons or notes (test greps every TEXT column)
- [x] Owner, lớp trưởng, tổ trưởng, student QR join all work with the unchanged 8-char codes; a revoked member cannot fetch wrapped keys
- [x] A 1.1-created class migrates on the owner's first 2.0 sync; other 2.0 members keep working; an old client gets 426
- [x] Losing all devices + using the recovery code restores readable data (test)
## Log
- 2026-12-04 (P18): end-to-end encryption.
  - New `src/crypto/`: b64, codes (device-made codes, same normalisation as the Worker), fields (`e1:` AES-GCM, AAD `classId|table|rowId|field`; mark rowId = `sessionId+studentId`), wrap (PBKDF2 600k code wrap `w1:`, student payload `p1:`, ECDH P-256 member wrap), rows (seal ops / open pulls, pure, also used by Worker tests), store (K non-extractable in `meta.classKey:<id>` + a copy sealed under a non-extractable `meta.deviceKey`, so an owner can re-wrap K for a new code without raw K at rest).
  - Sync: outbox stays plain; ops are sealed at send time (`hasKey`), pulls opened before `applyRemote`. Header `X-EA-Client: 2.0` = protocol, not app version (package.json is still 1.1.0 until P25). Worker schema 4: `classes.enc/enc_by/migrating`, `members.key_pub/key_wrapped`, `codes.wrapped`.
  - Worker: encrypted class + app without the header → 426 "Cập nhật ứng dụng để tiếp tục" on every authenticated route, /join, /recover. Staff without K → 409 `need_key` (with `myKey` when the owner answered). Plain names/notes/reasons on an encrypted class are rejected (`plaintext`); the 1.1 `reason` mirror is dropped (it said 'om' = health). New routes: `POST /classes/:id/me` (own name / key request), `/keys` (owner answers), `/encrypt/start`, `/encrypt`.
  - Joins: `/join` carries no name; the app sets it encrypted via `/classes/:id/me` (kept in `meta.pendingName` until K is here). Wrapped key / payload is erased from `codes` when the code is used. Students never get K: the activation code opens only their own name + class name (`meta.ownName`); pre-encryption students keep their local names.
  - Migration (owner's first 2.0 sync, `src/sync/migrate.ts`): K stored first, claim with `encrypt/start` (one owner device wins; `already_encrypted` + `by` tells the others to ask for K), re-upload guarded by each row's hlc, repeated until the server counts 0 plain rows (max 3 tries per app run).
  - Decisions that differ from the spec text: (1) old invite/activation/recovery codes cannot be re-wrapped (no device ever knew them), so migration deletes unused codes and issues a NEW recovery code, shown with the warning. (2) "wrapped copy keyed to their member token" is done with ECDH to a key the member device makes (the owner never knows other tokens); the owner device answers only members that were in the class when it encrypted it, once each.
  - UI: Cài đặt → Dữ liệu (3 lines, parent notice to copy, backup/restore/new-year as "Có ở bản cập nhật tới" until P24); recovery sheet warning; "Đang chờ khóa lớp" in Chia sẻ lớp; member rows without a name show their role.
  - Touched outside the listed Touches (minimum to keep QR join working): src/features/students/api.ts, src/features/card/identity.ts, src/types/attendance.ts (optional fields), src/sync/fakeServer.ts.
  - Tests: worker/test/privacy.test.ts (real Worker + app crypto: 3 roles + QR join, revoke, 426, recovery after losing every device, 1.1 migration, grep of every TEXT column), src/sync/privacy.test.ts (device side). Playwright e2e: class + invites + both joins pass in Chrome with PBKDF2 600k; afterwards the local D1 had 75/75 `e1:` student names, encrypted member/class names, 0 plain hits. The e2e then fails at `.seat` (seat map is read as list since P17) — pre-existing, logged in INBOX for P19.
  - Gotcha: code hashes are fast SHA-256, so someone holding the DB could brute-force an unused 8-char code within its lifetime (60 min invite / 14 days activation) and open what it wraps; used codes hold nothing. Recovery codes are 12 chars.

