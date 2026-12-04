Status: DONE
Needs: P27, P28
Touches: any (fixes only), docs/**, CLAUDE.md, HANDOFF.md, package.json, CHANGELOG.md
Model: Sonnet 5.5 · high — verify pass: "không để lỗi hay để sót" is the user's explicit bar
Chain: no
Deploy: yes ([release] 2.1.0) · Screenshots: ≤4
Read: CLAUDE.md, docs/spec/v2.1-simplify.md, docs/TESTING.md
## Do
- Walk every line of v2.1-simplify.md and check it in code + running app (web dev, 360 px, dark, Chữ lớn). Repo-wide greps from P26/P28/P27 Done-when again, now also over docs/, e2e/, .github/, android/, electron/.
- Sync e2e: owner + lớp trưởng against the local worker still green; a pre-2.1 backup and a DB with group/student members behave per §Old data.
- Docs: remove scan/group/tổ trưởng/student-card content from docs/spec/*.md (mark old sections "removed in 2.1" in one line instead of rewriting), DESIGN.md, TESTING.md, SETUP.md, CLAUDE.md (code map: no scan/card), HANDOFF.md (capacity line: only tap mode).
- Bump 2.1.0; CHANGELOG in plain Vietnamese: "Bỏ quét mã và tổ trưởng điểm danh để app gọn hơn; lớp trưởng và GVCN dùng như cũ; tài khoản tổ trưởng / thẻ học sinh cũ sẽ hết hiệu lực".
## Done when
- [x] Every v2.1-simplify.md line ticked in Log with how it was checked
- [x] Release workflow green (deploy, ci, release); worker migration ran (health check)
## Log
- 2026-12-04 (Sonnet 5.5 · high): checked every v2.1-simplify.md line.
  - §Removed 1 scan: `git grep -i zxing|barcode|qr-crypto|devicePub|deviceJkt|cardToken|activation|camera|features/scan|features/card` over src, worker, electron, android, e2e, .github, tools, public → empty; dist has no wasm/zxing/getUserMedia; deps gone from package.json; CAMERA absent from AndroidManifest.
  - §Removed 2 group: `groupsDone|GroupDone|myGroup|GroupProgress|Role 'group'` empty in src/worker except migration, old-data tests and Dexie v4 `groupsDone: null`. Worker `pull.ts` no longer returns `groupsDone: []` (leftover from P27).
  - §Removed 3 mode: onboarding walked in Chromium at 360 px dark: 3 steps (mấy lớp → cấp học → thiết lập lớp), no "Cách điểm danh"; session opens. `Session.mode: 'tap'` stays a wire field (Worker column) and `ClassSettings.mode` is not read/written.
  - §Kept: Theo tổ, tổ in edit/import/Excel, owner/class + invite QR, `MarkSource 'scan'|'card'` readable, `/c/:id` opens the session. Roster label "Tổ trưởng" (`roleTag to_truong`) kept on purpose (P28): it is a list label, not a marking mechanism.
  - §Old data: `oldData.test.tsx` (settings.mode scan/group, myRole student/group, guide cards), `actions.test.ts` (Dexie v2→v4), `todayLine.test.ts` (old scan session), worker `migrate.test.ts` (schema 5 revokes group/student, drops groups_done) and `api.test.ts` (group/student invites → 400, activation → 404) all green.
  - Tests: typecheck, unit 247 passed (5 skipped = XLSX_OUT sample files), worker 36 passed, build ok, slop_scan clean, `npm run e2e` 5/5 (owner + lớp trưởng against local worker).
  - Docs: qr.md reduced to a "removed in 2.1" note; product.md, data.md, tutorial.md, notes.md, TESTING.md (steps 4 and 12 deleted), HANDOFF.md, CLAUDE.md, README.md, INBOX.md (P16 scan-compaction line) cleaned. Old phase files (P02–P28) and docs/plan left as history.
  - Version 2.1.0 + CHANGELOG. Not done by hand: workflow results (see report/commit) and real-device checks.
- Released v2.1.0: ci, deploy, release all green (APK, AAB, EXE, latest.yml published). Worker migration ran: a non-health request after deploy (POST /api/join, bad code) returned a clean 404 invalid_code, no 500. Gotcha: `/api/health` doesn't call ensureSchema and its `version` was a stale constant (2.0.0) → set to 2.1.0 in worker/src/http.ts (follow-up [deploy]).
