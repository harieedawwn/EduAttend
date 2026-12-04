Status: CLAIMED 2026-12-04T15:30:57Z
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
- [ ] `grep -rniE "scan|camera|zxing|barcode|qr-crypto|devicePub|deviceJkt|cardToken|activation|'student'" src electron android/app/src/main` shows only: invite QR (uqr), read-only MarkSource values, comments explaining old-data handling
- [ ] typecheck, unit tests, build green; bundle no longer contains zxing wasm
- [ ] App opens a class whose stored settings say `mode:'scan'` and a class with `myRole:'student'` without error (unit test)
## Log
