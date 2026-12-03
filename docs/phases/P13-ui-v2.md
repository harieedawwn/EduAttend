Status: DONE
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
- [x] Screens at 360, 390, 768 and 1440 px, light and dark, for: onboarding, home, session (map + list), sheet, report, people, settings — attached to the Log as a contact sheet `docs/preview/ui-v2.png`
- [x] Contrast checked on computed colours (≥ 4.5:1 body, ≥ 3:1 large/icons); slop_scan clean; existing tests and e2e pass
## Log
- 2026-12-03: tokens.css = tokens-v2 + `--seal` (red signature in every palette), `--toast-action`, `--d-reveal`; default `data-palette="son"` (index.html + prefs). All wood/chalk CSS and DESIGN.md text removed (sound copy "gỗ trầm" kept: it is the approved sound character).
- Settings → Màu giao diện: 3 palette swatches rendered with each palette's own tokens + Sáng/Tối/Theo máy; circle reveal from the tap point (`src/app/themeSwitch.ts`, View Transitions). `src/app/chrome.ts` reads live `--bg` → theme-color meta, Android StatusBar style, Electron bg (IPC now sends hex; main validates and saves it).
- ≥ 900 px session: two panes (`desktop.css`, `SummaryPanel.tsx`, `useSeatFit.ts`); seats fill the height 64–120 px; arrows move between seats, 1–4 in the sheet, Ctrl/⌘+Z undo (`runToastUndo`). Switches now blue ink (focus), not red, so red stays for the one primary. Static skeleton while a session loads.
- Checks: contrast on computed colours, 3 palettes × 2 themes × 20 pairs = 120, all pass. Unit 137 ✓, worker 24 ✓, e2e 3 ✓, slop_scan clean. Contact sheet `docs/preview/ui-v2.png` (Home = session with one class).
- Gotchas: the web build without API skips "Bạn là ai?" and the recovery-code sheet; screenshot script must tolerate that. Untested on a real Android (status-bar style) and Electron (saved bg on next launch).
