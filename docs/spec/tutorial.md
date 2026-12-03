# Quick guide ("Hướng dẫn nhanh")

Goal: a teacher who never read anything understands the app in under 40 seconds, and can skip at any moment.

## When
- Once, right after onboarding finishes (before the first session screen), per role. Stored in prefs `guideSeen:<role>`.
- Again any time from Settings → "Xem hướng dẫn".

## Shape
- Full-screen layer on `--bg`. Top-right text button `Bỏ qua`. Bottom: progress dots + primary `Tiếp tục` (last card: `Bắt đầu điểm danh`, or `Xong` from Settings). Swipe left/right between cards (scroll-snap, `scrollIntoView` on buttons and arrow keys). Esc / Android back = `Bỏ qua`.
- Each card: a live demo in a phone-shaped frame (≈ 60 % of the height), then a title (≤ 6 words, 22 px) and one sentence (16 px). No paragraphs, no bullet lists, no "Mẹo".

## The demos are real UI, not videos
Each demo renders the real components (`SeatMap`, `MarkSheet`, `Toast`, `Stamp`, `Count`…) with a tiny fake class, inside a scaled frame (`transform: scale()` from a 390 px design width; `pointer-events: none`). A deterministic script drives it: a list of `{ at: ms, do: () => ... }` steps on a loop (3.5–5 s, 600 ms pause, restart). Sounds are muted inside demos. Why: no GIF/Lottie files to go stale or blur, always matches the current design and theme, works offline, ~0 KB.

### The pointer (user's asset — do not redraw)
- Use `assets/guide/hand-cursor.svg` exactly: the user's pixel-art hand (reference `hand-cursor-reference-by-user.png`), already converted cell-for-cell to a 24×23 SVG with `shape-rendering: crispEdges`. Render it at an integer multiple of its grid (48 px wide = 2 px per cell; 72 px on ≥ 900 px) so pixels stay sharp; `image-rendering: pixelated` if it is ever rasterised. Hotspot = fingertip top centre, grid (8.5, 0) → offset the element so that point lands on the target. Soft drop shadow `drop-shadow(0 2px 3px oklch(0 0 0 / .25))`.
- Motion feels like a real, decisive mouse: **move** 260–340 ms with `cubic-bezier(.2,.8,.2,1)` (fast start, gentle stop, no overshoot), short 60–90 ms settle before clicking; **click** = press `scale(.86)` in 70 ms (`ease-out`) then release to 1 in 120 ms (`cubic-bezier(.34,1.56,.64,1)`), and at the press instant a click ring at the hotspot (24 px circle, 2 px `--brand` stroke, scale .4 → 1.6, opacity .5 → 0, 320 ms `ease-out`). The UI reacts on the press frame, like a real click. Between cards the pointer glides from its last position, it never jumps.
- No hand-drawn illustrations, mascots or decorative shapes anywhere in the guide: only the real UI, the user's cursor, lucide icons and text.

- Only the visible card runs (IntersectionObserver); hidden tab pauses (`visibilitychange`).
- `prefers-reduced-motion`: no finger, no loop — the card shows its final state.
- A demo that throws must not break the guide: wrap each in an error boundary that falls back to a static final-state render.

## Cards
Teacher (owner):
1. **Cả lớp đã có mặt** — "Chỉ chạm vào bạn vắng hoặc đi trễ." Demo: finger taps a seat → sheet slides up → taps "Không phép" under Nghỉ học → seat turns red "Nghỉ K", count 24 → 23.
2. **Lỡ tay thì hoàn tác** — "Thanh nhỏ dưới màn hình có nút Hoàn tác trong vài giây." Demo: a mark → toast → finger taps Hoàn tác → seat back to normal.
3. **Chốt buổi, gửi báo cáo** — "Chốt xong, sao chép một chạm rồi dán vào Zalo." Demo: finger taps Chốt buổi → stamp lands → taps Sao chép báo cáo → a small preview bubble of the report text.
4. **Giao cho lớp trưởng, tổ trưởng** — "Tạo mã mời, các em nhập mã là chấm được phần của mình." Demo: invite sheet with a code `7K4M-9PQ2` appearing, then a second mini phone receives marks (counts update).
5. **Mất mạng vẫn chấm được** — "Mọi thứ lưu trên máy, có mạng sẽ tự gửi." Demo: a "Chờ có mạng" pill appears, a mark is added, then the pill disappears.
Ban cán sự: cards 1, 2 and a variant of 3 ("Xong tổ" for tổ trưởng). Học sinh: one card — "Đưa thẻ này cho người điểm danh" with the rotating QR demo.

All strings in `vi.ts` (`vi.guide.*`).
