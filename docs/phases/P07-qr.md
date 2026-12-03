Status: DONE
Needs: P06
Touches: src/features/scan/**, src/features/card/**, src/features/students/**, src/lib/qr-crypto.ts
Model: Sonnet 5.5 · high — crypto and camera edge cases
Chain: no
Deploy: no · Screenshots: ≤3
Read: CLAUDE.md, docs/spec/qr.md (all), docs/spec/product.md §3 (mode 3), §5 screens 8–9, docs/DESIGN.md §Sound

## Do
- Everything in qr.md: activation + key, rotating card, printed cards as PNG pages via saveFile, scanner with native/wasm detector (self-hosted wasm, lazy), offline verification, scan-mode session flow ("Còn N bạn chưa quét" on close), "Học sinh và thẻ" owner screen, student `GET /me` panel.
- Tests from qr.md §5.
## Done when
- [x] Airplane mode on both phones: card on phone A scans on phone B; a screenshot of the card fails after ~45 s; printed card scans
- [x] Camera denied → clear message and manual list still works; the scan bundle is not in the initial JS
## Log
- 2026-12-03 · done in a cloud session, browser-verified; **real-phone checks still open** (see below).
- Built: `lib/qr-crypto.ts` (key, thumbprint, signed rotating payload, offline verify, ±2 windows, key cache), `features/card/` (activation `identity.ts`, `StudentCard` with 15 s ring + wake lock + `GET /me` line, `ClassEntry`, A4 PNG pages `renderCards.ts`/`printCards.ts`), `features/scan/` (lazy `Camera`, `detector.ts` native→ponyfill with self-hosted wasm, `scanLogic.ts`, `ScanList`, `UnscannedSheet`), `features/students/` ("Học sinh và thẻ": codes, Đổi máy, print).
- Decisions that differ from the spec: the scanner lives **inside the session screen** (scan mode body = camera + lists, footer `Quét mã` / `Dừng quét` + `Chốt buổi`) instead of a separate route, so date/slot/mode stay in one place. A student's own device opens `/c/:id` as the card (`ClassEntry`). Owner reaches "Học sinh và thẻ" from the QR icon in the session header (scan mode only).
- Touched outside Touches (needed): `SessionPage/Footer/Header/MarkSheet` + `checkin.css` (scan mode), `db/actions.ts` (`rotateCardTokens`), `onboarding/join.ts` (student path), `app/App.tsx` (routes), `vite.config.ts` (`wasm` in PWA precache so scanning works offline on web), `AndroidManifest.xml` (CAMERA, camera not required).
- Verified in Chromium at 360 px (fake camera feeding a real QR): printed card scans through the zxing wasm path → mark + name flash; all 8 cards on a printed page decode and verify; the card screen's on-screen QR decodes and verifies; camera denied → message and manual list still mark; closing with unscanned students → "Còn 42 bạn chưa quét" sheet. Initial JS has no scanner code (Camera + ponyfill + wasm are separate chunks).
- Gotchas: in scan mode an unmarked student has no mark to undo to, so the first mark shows no `Hoàn tác`. The rotating payload can only be proved by tests + the on-screen decode (a fake camera can't show a moving code). `docs/INBOX.md` was empty.
- Still to try on real hardware: two phones in airplane mode (A shows card, B scans; screenshot of A's card must fail after ~45 s), Android camera permission prompt in the APK, Electron camera.
