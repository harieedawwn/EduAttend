Status: CLAIMED 2026-12-03T11:18Z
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
- [ ] Airplane mode on both phones: card on phone A scans on phone B; a screenshot of the card fails after ~45 s; printed card scans
- [ ] Camera denied → clear message and manual list still works; the scan bundle is not in the initial JS
## Log
