# Inbox
Write bugs and wishes here, one per line. The executor fixes small ones before its phase and turns big ones into phase files.

- 
- (P18 found, for P19) e2e/sync.spec.ts and ui.spec.ts still drive the seat map (`.seat`, `.desks-h`, onboarding "Sơ đồ bàn"); since P17 `view: 'map'` is read as list, so both fail after the joins. Rewrite markAbsent/seatStates for the list view in P19.
- (P16, decision) Scan-session compaction: storage grows ~4–5 MB per class per year in scan mode (500 MB per DB on Free ≈ 100 classes/year), but deleting `present` rows on close adds ~28 % writes (scan day 300 → 384, quota target ≤ 330). Ship it only if storage binds before writes for you; it also needs client changes (reopen must re-materialise `present`). Default: leave as is until a school actually nears 100 scan-mode classes.
