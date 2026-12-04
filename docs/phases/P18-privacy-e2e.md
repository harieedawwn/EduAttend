Status: CLAIMED 2026-12-04 05:51 UTC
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
- [ ] Worker DB after a full e2e test contains no plaintext student/member names, reasons or notes (test greps every TEXT column)
- [ ] Owner, lớp trưởng, tổ trưởng, student QR join all work with the unchanged 8-char codes; a revoked member cannot fetch wrapped keys
- [ ] A 1.1-created class migrates on the owner's first 2.0 sync; other 2.0 members keep working; an old client gets 426
- [ ] Losing all devices + using the recovery code restores readable data (test)
## Log
