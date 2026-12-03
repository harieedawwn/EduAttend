# Design — locked direction

Visual reference that already works: `docs/preview/index.html` (open it in a browser; it is the taste gate the user saw). Tokens: `src/styles/tokens.css`. Copy: `src/constants/vi.ts`. Load the art-direction and web-ui-multidevice skills for any UI phase.

## Concept
**The classroom's own materials**: chalkboard green (bảng), chalk (phấn), honey wood (bàn gỗ), a paper register (sổ điểm danh). Light theme = a clean register page; dark theme = the chalkboard itself, where the primary button turns honey-wood (the board's wooden frame). Mode: *Operate* — precise, familiar patterns, brand only in details.

**Signature interaction**: tap a seat on the wooden desk → the sheet slides up → one tap records it with a paper-on-wood sound. **Peak moment**: "Chốt buổi" → a rubber-stamp badge `Đã chốt 07:20` lands beside the count (scale 1.25 → 1 with a small spring, rotated −5°) with the book-closing sound and a short vibration.

## Icon (default: Nét phấn — waiting for the user's pick)
Sources in `assets/icon/<name>/icon.svg`, regenerate with `python3 tools/make_icons.py` (writes icons2/; copy over). Directions: `phan` (tapered chalk tick = raised arm, honey-wood head with lamp highlight, chalk texture filter, soft shadow), `banggo` (green board inset on a wood tile, chalk tick + head, chalk stick on the tray), `chu_e` (lowercase e whose tail kicks up into a tick), `so` (register page with a wood ribbon, last row ticked). Craft rules used: one idea, recognisable silhouette at 24 px, stroke weight varies (thick at the joint, tapering to the tip), real materials (chalk grain, wood with a light source), light from top-left everywhere, one soft shadow, mark inside the 61 % adaptive safe circle. Generated sizes: Android adaptive (foreground = `#mark` group, background = the tile; monochrome = mark in one colour), PWA 192/512 + maskable, apple-touch 180, favicon.svg, Windows .ico. SVG filters (chalk) must be rasterised to PNG for Android/Windows (resvg or sharp), never shipped as live SVG to launchers.

## Splash
`src/features/splash/splash.ts` + `splash.css`. Cold start only (sessionStorage flag), ≤ 1.2 s, tap to skip, reduced motion → static 450 ms. The check draws (560 ms ease-out), the head rises with a light spring, then the overlay fades 260 ms while the mark grows 6 % — the app is already rendered underneath, so nothing waits on it. Android system splash = background colour only (blank icon) so there is no flash.

## Colour roles (values in tokens.css)
- 60 % `--bg`, 30 % `--surface`/`--surface-2`, 10 % `--brand` — spent only on the one primary action per screen (Chốt buổi, Hoàn tất, Xem mở app…).
- `--wood` is decoration with meaning: desk cards (`color-mix(in oklch, var(--wood) 30%, var(--surface))` light, 14 % dark), the stamp, the icon head. Never on text.
- States, always with a word, never colour alone: late = amber, nghỉ có phép = blue, nghỉ không phép = red; contrast ≥ 5.5:1 in both themes (checked).
- Orange `--flag` dot = needs attention (product.md §7), always with an aria-label and the sentence in the sheet.

## Type
Be Vietnam Pro (local via @fontsource, latin + vietnamese subsets, 400/500/600/700), fallback `-apple-system, BlinkMacSystemFont, Segoe UI, Roboto`. Scale 12 / 13.5 / 16 / 18 / 22 / 28 / 34. Class name and count 28 bold, tracking −0.02em. `tabular-nums` on every count, time and date. Inputs 16 px. Line height ≥ 1.2 for stacked diacritics.

## Components (build these once in `src/ui/`, reuse everywhere)
| Component | Spec |
|---|---|
| `Button` | variants `primary` (brand), `secondary` (surface-2), `ghost` (ink-2); min-height 44 (footer 52); radius 14; press `scale(.97)` 120 ms; label = what happens |
| `Segmented` | track surface-2 radius 14, 4 px padding; selected = surface + shadow; 40 px tall |
| `Sheet` | bottom sheet, radius 24 top, slides with `--ease-drawer` 320 ms, scrim fades; drag the handle/header down to close (distance > 90 px or velocity > 0.6 px/ms), rubber-band upward ×0.2; Esc and scrim close; focus first action on open, return focus on close; `role=dialog aria-modal` |
| `Toast` | one at a time, ink background, 52 px, above the footer; 3.5 s; optional action (`Hoàn tác`) in wood colour; slides 12 px + fade |
| `SeatMap` | "Bảng" bar (surface-2, 30 px, 62 % width) above; desk grid columns = dãy with 8 px gaps (12 px between rows); desk card padding 4, radius 14, wood tint; seats 46 px min, radius 10, surface; < 520 px wide → seats stack in the desk; name 13 px 2-line clamp; marked → name 1 line + status line 11 px (`Trễ 07:18`, `Nghỉ P`, `Nghỉ K`) and state colours; new mark plays `pop` (scale .92 → 1, 260 ms) |
| `GroupList` | per tổ: header `Tổ 2` + `9/10` right (ink-2, 13.5 semibold); rows 52 px, full name, status chip right (pill, the only pills besides reason chips) |
| `MarkSheet` | exactly as the preview: name, `Tổ 2, bàn 3`, current chip; `Lý do` chips; `Đi trễ lúc 07:18` → [Có phép][Không phép] (amber); `Nghỉ học` → [Có phép] (blue) [Không phép] (red); [Có mặt] full width when marked; buttons 54 px |
| `Count` | `42/45` with `/45` smaller in ink-2; change animates translateY 6 px + fade 220 ms |
| `Stamp` | wood border 2 px, radius 8, 12 px bold wood-ink text, rotated −5°, spring in |
| `StatusPill` | tiny, top bar: grey dot + `Chờ có mạng`; nothing when synced |
| `OnboardingStep` | one question, big title (28), 2–4 choice cards (min 64 px, icon 24 + label 18 semibold), choosing advances with a 220 ms slide-left; back arrow top-left; progress dots |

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
Silent: scrolling, typing, navigation, opening/closing sheets by drag, toasts. Settings: sound on by default, vibration on by default (Android). Play on `click` (not pointerdown — scrolling would trigger it). User picks: _(none yet — all `-a`)_.

## Copy
All text in `src/constants/vi.ts`. Plain standard Vietnamese, sentence case, no period on headings, no hint text under buttons, no IT words (`Đồng bộ` only in Settings; in the UI it's `Chờ có mạng` / `Gửi ngay`). Dates `03/12/2026`, times `07:18`, weekday `thứ Năm`.

## Bans (scan with `python3 tools/slop_scan.py src`)
Purple/blue gradients, glass/backdrop blur, glows, eyebrow labels, pill badges over headings, emoji icons, three equal feature cards, cards inside cards, scroll-reveal animations, `transition: all`, `100vh`, `outline: none` without a focus ring, hint boxes ("Mẹo:"), filler words (thông minh, tối ưu, liền mạch, trải nghiệm tuyệt vời), made-up stats. The only gradient is the chalkboard light on the icon/splash (it depicts light on the board).
