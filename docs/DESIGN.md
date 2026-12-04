# Design

Tokens: `src/styles/tokens.css` (source: `docs/design/tokens-v2.css`). Approved look: `docs/preview/palette.html`; current screens: `docs/preview/ui-v2.png` (360/390/768/1440 px, light and dark). Copy: `src/constants/vi.ts`. Load the art-direction and web-ui-multidevice skills for any UI phase.

## Concept: "Giấy và mực"
The icon's own materials: cream paper (the register page), blue ink (what the teacher writes, selection, focus) and the red drop (the seal). Mode: *Operate* — precise, familiar patterns, brand only in details.

**Signature interaction**: tap a seat → the sheet slides up → one tap records it with a paper-on-wood sound. **Peak moment**: "Chốt buổi" → a red seal `Đã chốt 07:20` lands beside the count (scale 1.25 → 1 with a small spring, rotated −5°) with the book-closing sound and a short vibration.

## Palette
`<html data-palette data-theme>`; Settings → "Màu giao diện" offers three palettes + Sáng / Tối / Theo máy (pref `palette`, `theme` in `src/app/prefs.ts`).
| Palette | Leads with | Use |
|---|---|---|
| `son` — Dấu son (**default**, user pick 2026-12-03) | red-seal primary, blue for selection/focus | everyone unless they change it |
| `muc` — Mực xanh | blue-ink primary, red only as the seal/dot | option |
| `trang` — Trắng tinh | cool white, blue primary | option |
`son` dark stays soft: warm graphite `oklch(.245 .01 50)`, coral primary `oklch(.75 .12 33)`; never red-on-black.
Switching palette or theme grows the new look as a circle from the tap point (`src/app/themeSwitch.ts`, View Transitions, `--d-reveal`; instant without the API or with reduced motion). System chrome follows the live `--bg` (`src/app/chrome.ts`): `<meta theme-color>`, Android status-bar icon style, Electron window background (saved for the next launch).

## Colour roles (values in tokens.css)
- 60 % `--bg`, 30 % `--surface`/`--surface-2`, 10 % `--brand` — spent only on the one primary action per screen (Chốt buổi, Hoàn tất, Tạo mã mời…).
- **Red is the signature**: `--seal` is the icon's red in every palette (the stamp, `Đã chốt`). In `son` it is also the primary; in `muc`/`trang` red appears only as seal and attention dot.
- Selection and focus are blue ink (`--focus`): switches on, chosen palette, focus rings, text selection. `--accent-soft` tints notes (arrange hint, role tags).
- Seat map: `--desk` behind each desk, `--seat` for seats. No wood, no chalkboard.
- States, always with a word, never colour alone: late = amber, nghỉ có phép = blue, nghỉ không phép = red.
- Contrast is checked on computed colours for all 3 palettes × 2 themes (120 pairs, ≥ 4.5:1 text, ≥ 3:1 icons/borders) — P13 log.
- Toast: ink chip; its action uses `--toast-action` (brand hue lifted/deepened to read on ink).

## Icon (designed by the user — APPROVED 2026-12-03, locked)
`assets/icon/eduattend/`: cream tile `#FDFBF4`, blue tick (`#2253D1`) whose long stroke swells upward and pinches into a red drop (`#EC4F39`), purple at the neck (radial gradient centred on the drop). `reference-by-user.png` is the user's design. The vector is **one pen stroke**: disks along a centreline (straight C0→vertex→arm, Catmull-Rom for the neck and drop), fitted to the reference (`tools/icon/fit.py`, IoU ≈ 0.97); `tools/icon/geo.py` writes `icon.svg`. `foreground.svg` = Android adaptive foreground (background cream), `monochrome.svg` = themed icon. Don't redesign; no 3D, glass or extra shapes.

## Splash (APPROVED 2026-12-03, locked)
`src/features/splash/markAnim.ts` rebuilds the silhouette every frame from the same centreline (no masks, no stitched pieces): the tick draws as a pen stroke (380 ms, cubic-bezier(.8,0,.12,1), decisive) while the mark settles from 0.92; a blue drop buds out of the stroke's end on a damped spring (ζ 0.55, 2.5 Hz) with the neck thinning as it stretches; red ignites inside the drop and spreads down the neck (320 ms); a 1.2 % nudge when it lands; then `splash.ts` fades 260 ms. ≈ 0.95 s, tap to skip, cold start only, reduced motion → final frame. Reference: docs/preview/icon.html. Android 12 system splash: background `#FDFBF4`, blank icon.

## Type
Be Vietnam Pro (local via @fontsource, latin + vietnamese subsets, 400/500/600/700), fallback `-apple-system, BlinkMacSystemFont, Segoe UI, Roboto`. Scale 12 / 13.5 / 16 / 18 / 22 / 28 / 34. Class name and count 28 bold, tracking −0.02em. `tabular-nums` on every count, time and date. Inputs 16 px. Line height ≥ 1.2 for stacked diacritics.

## Components (build these once in `src/ui/`, reuse everywhere)
| Component | Spec |
|---|---|
| `Button` | variants `primary` (brand), `secondary` (surface-2), `ghost` (ink-2); min-height 44 (footer 52); radius 8 (`--r-md`); press `scale(.97)` 120 ms; label = what happens |
| `Segmented` | track surface-2 radius 8, 4 px padding, items radius 4 (outer − padding); selected = surface + shadow; 40 px tall |
| `Sheet` | bottom sheet, radius 12 top (`--r-sheet`), slides with `--ease-drawer` 320 ms, scrim fades; drag the handle/header down to close (distance > 90 px or velocity > 0.6 px/ms), rubber-band upward ×0.2; Esc and scrim close; focus first action on open, return focus on close; `role=dialog aria-modal` |
| `Toast` | one at a time, ink background, 52 px, above the footer (≥ 900 px: centred in the left pane); 3.5 s; optional action (`Hoàn tác`) in `--toast-action`; slides 12 px + fade |
| `SeatMap` | "Bảng" bar (surface-2, 30 px, 62 % width) above; desk grid columns = dãy with 8 px gaps (12 px between rows); desk card padding 4, radius 8, `--desk`; seats 46 px min, radius 6, surface; < 520 px wide → seats stack in the desk; name 13 px 2-line clamp; marked → name 1 line + status line 11 px (`Trễ 07:18`, `Nghỉ P`, `Nghỉ K`) and state colours; new mark plays `pop` (scale .92 → 1, 260 ms) |
| `GroupList` | per tổ: header `Tổ 2` + `9/10` right (ink-2, 13.5 semibold); rows 52 px, full name, status chip right (pill, the only pills besides reason chips) |
| `MarkSheet` | exactly as the preview: name, `Tổ 2, bàn 3`, current chip; `Lý do` chips; `Đi trễ lúc 07:18` → [Có phép][Không phép] (amber); `Nghỉ học` → [Có phép] (blue) [Không phép] (red); [Có mặt] full width when marked; buttons 54 px |
| `Count` | `42/45` with `/45` smaller in ink-2; change animates translateY 6 px + fade 220 ms |
| `Stamp` | `--seal` border 2 px, radius 8, 12 px bold `--seal` text, rotated −5°, spring in |
| `StatusPill` | tiny, top bar: grey dot + `Chờ có mạng`; nothing when synced |
| `OnboardingStep` | one question, big title (28), 2–4 choice cards (min 64 px, icon 24 + label 18 semibold), choosing advances with a 220 ms slide-left; back arrow top-left; progress dots |

| `Switch` | on = `--focus` track, `--surface` thumb |

## Desktop and tablet (≥ 900 px)
Session is a two-pane workspace (`src/features/checkin/desktop.css`): left = header, tools and the seat map, whose seats grow to fill the pane height (`useSeatFit`: 64–120 px, names one line at 15 px); right = a 320 px panel on `--surface`: Nghỉ có phép / Nghỉ không phép / Đi trễ lists with times (tap = the same sheet), `Sao chép báo cáo` (secondary) and the primary (`Chốt buổi`…). Below 900 px the wrappers are `display: contents` and the phone layout is unchanged.
**Keyboard**: arrow keys move focus to the nearest seat in that direction; Enter opens the sheet; in the sheet 1–4 = Trễ có phép, Trễ không phép, Nghỉ có phép, Nghỉ không phép (key hints shown with a fine pointer); Ctrl/⌘+Z = Hoàn tác while the toast is up.

Icons: lucide-react, stroke 1.75, 20 px in buttons, 24 in onboarding cards. No emoji anywhere.

## Motion
Durations and curves from tokens. Sheet 320 ms drawer curve; toast 200–240 ms; segmented/tabs no animation beyond colour (used often); screen push 260 ms (translateX 24 px + fade) only for onboarding and opening a class. No idle loops, no scroll reveals. `prefers-reduced-motion`: movement removed, fades kept.

## Sound (user-approved character: "thẻ giấy đặt lên bàn gỗ trầm", no pitched woodblock/drum)
Real CC0 Foley (Kenney) mixed by `tools/sfx/mix.py`, files in `public/sfx/`, player `src/sound/sound.ts`. Default variant `-a` for each; the user may pick others from the preview — record picks here.
| Event | Sound | Haptic (Android) |
|---|---|---|
| tap a seat / row (opens sheet) | `tap` | light impact |
| choose a status in the sheet, copy report | `select` | light impact |
| Hoàn tác | `undo` | none |
| Chốt buổi, Duyệt và chốt, Xong tổ | `commit` (book closes) | success notification |
| valid scan | `scanOk` | light impact |
| invalid/expired scan | `scanErr` | warning notification |
| switches, segmented view change, reason chip | `toggle` | none |
Silent: scrolling, typing, navigation, opening/closing sheets by drag, toasts. Settings: sound on by default, vibration on by default (Android). Play on `click` (not pointerdown — scrolling would trigger it). Picks (user delegated, decided 2026-12-03 — keep unless the user asks):
| Sound | File | Why |
|---|---|---|
| tap | `tap-b` | paper card + a book-on-desk body: the deepest wood of the three, and the sound heard most, so it carries the "gỗ trầm" character |
| select | `select-a` | a short slide then the card lands: reads as "filed this student", clearly different from tap |
| undo | `undo-a` | a slide with no landing: taking the card back, lighter than anything that commits |
| commit | `commit-a` | the register closing on the desk: literally "chốt sổ", the one weighty moment |
| scanOk | `scanOk-b` | the lightest, brightest card tap: heard 40+ times in a row while scanning, so it must not tire the ear |
| scanErr, toggle | `-a` (only option) | |

## Copy
All text in `src/constants/vi.ts`. Plain standard Vietnamese, sentence case, no period on headings, no hint text under buttons, no IT words (`Đồng bộ` only in Settings; in the UI it's `Chờ có mạng` / `Gửi ngay`). Dates `03/12/2026`, times `07:18`, weekday `thứ Năm`.

## Bans (scan with `python3 tools/slop_scan.py src`)
Purple/blue gradients, glass/backdrop blur, glows, eyebrow labels, pill badges over headings, emoji icons, three equal feature cards, cards inside cards, scroll-reveal animations, `transition: all`, `100vh`, `outline: none` without a focus ring, hint boxes ("Mẹo:"), filler words (thông minh, tối ưu, liền mạch, trải nghiệm tuyệt vời), made-up stats. The only gradient is the icon's own (blue → purple neck → red drop) on the icon/splash.


## Radius, elevation, text size (v2, P20)
- Radii: `--r-xs 4 · --r-sm 6 · --r-md 8 · --r-lg 10 · --r-sheet 12`; nested radius = outer − padding. Pills only for small status chips.
- One elevation: `--shadow` = `0 1px 2px` + `0 4px 12px -6px` at ≤ .10 alpha. A surface that has a 1 px `--line` border has no shadow.
- Font sizes are rem; `html[data-big="1"]` (Settings → Giao diện → Chữ lớn) scales the root ×1.15, applied before first paint from localStorage `ea-big`.
