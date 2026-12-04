Status: DONE
Needs: P25
Touches: src/**, package.json, package-lock.json, android/app/src/main/AndroidManifest.xml, electron/**, e2e/**
Model: Sonnet 5.5 · medium — mostly deletion against a precise spec; typecheck + tests catch leftovers
Chain: no
Deploy: no · Screenshots: ≤2
Read: CLAUDE.md, docs/spec/v2.1-simplify.md
## Do
- Remove everything in v2.1-simplify.md §Removed 1 (scan / cards / student role) on the client, plus §Removed 3 for the 'scan' value (leave 'group' to P28, but you may already narrow the onboarding/settings choice if it's simpler — then note it in Log).
- Old data rules from §Old data for students/cards/role 'student'.
- Remove deps `zxing-wasm`, `barcode-detector` (npm uninstall), camera permission in AndroidManifest and Electron main, camera strings and all scan/card strings in vi.ts, CardDemo + its guide card.
- Delete tests of removed code; fix the rest. Keep files ≤300 lines.
## Done when
- [x] `grep -rniE "scan|camera|zxing|barcode|qr-crypto|devicePub|deviceJkt|cardToken|activation|'student'" src electron android/app/src/main` shows only: invite QR (uqr), read-only MarkSource values, comments explaining old-data handling
- [x] typecheck, unit tests, build green; bundle no longer contains zxing wasm
- [x] App opens a class whose stored settings say `mode:'scan'` and a class with `myRole:'student'` without error (unit test)
## Log

- Removed: features/scan, card, students (route /c/:id/students, "Học sinh và thẻ", codes sheet), lib/qr-crypto, CardDemo + guide card, activation codes (sync/codes.ts keeps invite/recovery), student onboarding path ("Học sinh"), student `own` name machinery (crypto/rows, sync/keys, wrap payload), rotateCardTokens, Student.devicePub/deviceJkt/cardToken, scan sounds (scanOk/scanErr mp3 + DESIGN rows + mix.py), deps zxing-wasm + barcode-detector, Android CAMERA permission, Electron camera handler (now denies all permission requests).
- `Mode` narrowed to 'tap'|'group'; `Role` to owner|class|group. Onboarding "Cách điểm danh" step still offers tap/group — P28 removes the step with group mode (spec §3 full removal of `settings.mode` is left to P28).
- Old data: `/c/:id` now always opens SessionPage; stored role 'student' → default guide cards, no crash; old scan-mode sessions still count only explicit present on the home line (todayLine, commented). Test: features/checkin/oldData.test.tsx.
- Gotcha: sync/codes.ts is shared with invite/recovery (keyCode) — don't delete it. Server (P27) still has activation endpoints until it runs.