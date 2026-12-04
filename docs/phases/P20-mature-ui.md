Status: CLAIMED 07:53Z 2026-12-04
Needs: P19
Touches: src/styles/tokens.css, src/ui/**, src/features/settings/LookSection.tsx, src/constants/vi.ts, docs/DESIGN.md
Model: Sonnet 5.5 · medium — values are fixed in the spec; work is applying them consistently
Chain: ok
Deploy: no · Screenshots: ≤3
Read: CLAUDE.md, docs/spec/v2.md §4.2, docs/DESIGN.md; load skill art-direction
## Do
- Apply v2.md §4.2 token values; fix components that hard-code larger radii or stack border + shadow (art-direction §3: one elevation per surface). Nested radius = outer − padding.
- "Chữ lớn" switch in Giao diện (root font-size × 1.15, persisted, applied before first paint). Check every screen at 1.15 on 360 px: nothing clipped.
- Update docs/DESIGN.md radius/shadow lines.
## Done when
- [ ] Screens compared before/after at 360 px light + dark + Chữ lớn (3 screenshots); no clipped text
- [ ] slop_scan clean, tests pass
## Log
