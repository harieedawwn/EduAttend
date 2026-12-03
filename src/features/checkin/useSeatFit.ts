// ≥ 900 px: seats grow to fill the pane's height (64–120 px), so a 6-row class fills a laptop screen
// instead of sitting small at the top. Below 900 px the CSS default (46 px) stays.
import { useLayoutEffect, type RefObject } from 'react';

const MIN = 64, MAX = 120;
const ROW_EXTRA = 8 + 12; // desk padding (4 + 4) + gap between rows
const FIXED = 30 + 16 + 20 + 12 + 24; // Bảng bar + its margin, "Tổ n" header row + gap, bottom padding

export function useSeatFit(ref: RefObject<HTMLElement | null>, rows: number) {
  useLayoutEffect(() => {
    const el = ref.current;
    const pane = el?.closest<HTMLElement>('.ck-main');
    if (!el || !pane) return;
    const wide = matchMedia('(min-width: 900px)');
    const fit = () => {
      if (!wide.matches || !rows) { el.style.removeProperty('--seat-h'); return; }
      const top = el.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop;
      const avail = pane.clientHeight - top - FIXED;
      const h = Math.max(MIN, Math.min(MAX, Math.floor(avail / rows - ROW_EXTRA)));
      el.style.setProperty('--seat-h', `${h}px`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(pane);
    wide.addEventListener('change', fit);
    return () => { ro.disconnect(); wide.removeEventListener('change', fit); };
  }, [ref, rows]);
}

/** Arrow keys move focus to the nearest seat in that direction (works for any layout, stacked or side by side). */
export function moveSeatFocus(root: HTMLElement, key: string): boolean {
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  const cur = document.activeElement;
  if (!dir || !(cur instanceof HTMLElement) || !root.contains(cur)) return false;
  const seats = [...root.querySelectorAll<HTMLElement>('button.seat')];
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | undefined, score = Infinity;
  for (const s of seats) {
    if (s === cur) continue;
    const b = s.getBoundingClientRect();
    const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
    const along = dx * dir[0] + dy * dir[1];
    if (along <= 1) continue;
    const across = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
    const d = along + across * 2;
    if (d < score) { score = d; best = s; }
  }
  best?.focus();
  return true;
}
