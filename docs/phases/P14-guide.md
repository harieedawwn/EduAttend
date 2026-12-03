Status: CLAIMED 2026-12-03 13:15 UTC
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
- [ ] The pointer is `assets/guide/hand-cursor.svg` unchanged, rendered at 48/72 px, crisp; no other drawn artwork in the guide
- [ ] Each card loops cleanly 10 times in a row without drift (test with fake timers) and looks right at 360 px and 1440 px, light and dark
- [ ] Skip works from every card; Settings → "Xem hướng dẫn" reopens it; reduced motion shows static final states
- [ ] No new network requests, bundle impact < 25 KB gzip (lazy-loaded chunk)
## Log
