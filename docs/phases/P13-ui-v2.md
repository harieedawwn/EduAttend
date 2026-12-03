Status: CLAIMED 2026-12-03 12:55 UTC
Needs: P11
Touches: src/styles/**, src/ui/**, src/features/**/*.css, src/features/checkin/** (layout only), src/app/**, src/features/settings/**, src/constants/vi.ts, docs/DESIGN.md
Model: Opus 5.5 · medium — the visual redesign; taste and layout decisions a spec can't fully pin down
Chain: no
Deploy: yes ([deploy]) · Screenshots: ≤8
Read: CLAUDE.md, docs/DESIGN.md (all), docs/design/tokens-v2.css, docs/preview/palette.html (the approved look — open it), docs/spec/product.md §4–5. Skills: art-direction, web-ui-multidevice.

## Do
- Replace `src/styles/tokens.css` with `docs/design/tokens-v2.css` (concept "Giấy và mực": cream paper, red seal as the primary, blue ink for selection/focus). Remove every wood/chalkboard reference (`--wood`, wood desk tint, chalk wording) in CSS, DESIGN.md and comments. Default palette **`son` (Dấu son)**, the user's pick (DESIGN.md §Palette); its dark variant must stay soft (as in tokens-v2.css). Settings → "Màu giao diện" offers the three palettes (Mực xanh / Dấu son / Trắng tinh) + Sáng/Tối/Theo máy; switching animates with a circle reveal from the tap point (View Transitions when available, instant otherwise).
- Status-bar / theme-color / Android `StatusBar` style follow the palette and theme; Electron `backgroundColor` too.
- **Desktop and tablet (≥ 900 px)**: today the seat map sits small in a wide empty page. Make it a two-pane workspace: left = seat map that scales its seats up to fill the height (min 64 px, max 120 px tall, names on one line at 15 px), right = a 320 px panel with the live summary (Vắng có phép / không phép / Đi trễ lists with times, tap = same sheet), the report copy and the primary `Chốt buổi`. Keyboard: arrow keys move focus between seats, Enter opens the sheet, 1–4 pick the four statuses inside the sheet, Ctrl+Z = Hoàn tác.
- Polish pass on every screen with the art-direction checklist: one primary per screen, spacing rhythm, no boxes inside boxes, empty states with one action, skeletons for loading, consistent icon stroke 1.75, the onboarding cards as big tappable choices. Kill anything that reads as AI-made (eyebrows, filler copy, decorative gradients). Keep everything that works.
- Update DESIGN.md: concept, roles, palettes, the red-is-signature rule, desktop layout, keyboard shortcuts.
## Done when
- [ ] Screens at 360, 390, 768 and 1440 px, light and dark, for: onboarding, home, session (map + list), sheet, report, people, settings — attached to the Log as a contact sheet `docs/preview/ui-v2.png`
- [ ] Contrast checked on computed colours (≥ 4.5:1 body, ≥ 3:1 large/icons); slop_scan clean; existing tests and e2e pass
## Log
