Status: DONE
Needs: P13
Touches: src/features/guide/**, src/features/settings/** (entry only), src/app/** (mount only), src/constants/vi.ts
Model: Opus 5.5 · medium — the animated demos need taste and timing; spec is precise on structure
Chain: no
Deploy: yes ([deploy]) · Screenshots: ≤6
Read: CLAUDE.md, docs/spec/tutorial.md (all, especially "The pointer"), assets/guide/hand-cursor.svg, docs/DESIGN.md (motion, components). Skills: art-direction, web-ui-multidevice.

## Do
- Build the guide exactly as docs/spec/tutorial.md: real components in scaled frames, scripted finger, per-role cards, Bỏ qua / Tiếp tục / dots / swipe, reduced motion, error boundary fallback, only the visible demo runs.
- `src/features/guide/script.ts` (step runner with pause/resume/reset, pure and unit-tested), `demos/*.tsx` one file per card, `Guide.tsx` shell.
## Done when
- [x] The pointer is `assets/guide/hand-cursor.svg` unchanged, rendered at 48/72 px, crisp; no other drawn artwork in the guide
- [x] Each card loops cleanly 10 times in a row without drift (test with fake timers) and looks right at 360 px and 1440 px, light and dark
- [x] Skip works from every card; Settings → "Xem hướng dẫn" reopens it; reduced motion shows static final states
- [x] No new network requests, bundle impact < 25 KB gzip (lazy-loaded chunk)
## Log
- 2026-12-03: Built `src/features/guide/`: `script.ts` (runner anchored to the cycle start, pause/resume/reset, `tap()` timing from the spec), `pointer.tsx` (hand-cursor.svg imported unchanged, 2 px/cell, 3 px/cell ≥ 900 px, integer translate, WAAPI move/press/ring), `demos/*` one file per card on real `SeatMap`, `MarkSheet`, `Sheet`, `SessionFooter`, `Count`, `Stamp`, `StatusPill`, toast/card/invite CSS, `Guide.tsx` shell (scroll-snap, IntersectionObserver picks the running card, visibilitychange pauses, reduced motion = still final frame, double error boundary), `GuideHost.tsx` + `store.ts` (eager, tiny; Guide is a lazy chunk 5.6 KB + 1.3 KB CSS gzip). Settings → "Xem hướng dẫn" (owner if any class is ours, else first class's role; last button "Xong").
- Trigger: first time `/c/:id` opens with a role whose `guideSeen:<role>` meta is unset — so existing users also see it once after updating. It waits while the recovery-code sheet is open (would otherwise cover it).
- Tests: `script.test.ts` + `demos/demos.test.tsx` (each demo 10 cycles with fake timers, identical visible DOM at 4 probe points per cycle, every finger target exists). e2e: added `skipGuide()` to `e2e/helpers.ts`/`ui.spec.ts` (outside Touches, needed because the guide now opens on the first class screen); 3/3 pass.
- Gotchas: demo frames are `inert` so the real Sheet can't steal focus; demo sheets' `onClose` = Bỏ qua, so Esc/Android back inside a demo still skips. Wide windows: `.gd-screen .desk { grid-auto-flow: row }` keeps the phone layout (checkin uses viewport queries). MarkSheet's "Đi trễ lúc" shows the real clock, not 07:18. Sound is muted while the guide is open. Checked at 360×740 light, 1440×900 dark, reduced motion; no network requests.
