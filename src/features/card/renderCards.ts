// Printed cards (qr.md §3): A4 at 150 dpi (1240×1754), 8 cards (2×4). Each card: class, full name, QR 300 px, thin cut border.
import { encode } from 'uqr';
import { vi } from '../../constants/vi';
import { cardPayload } from '../../lib/qr-crypto';
import type { Student } from '../../types/attendance';

export const PAGE_W = 1240, PAGE_H = 1754, COLS = 2, ROWS = 4, PER_PAGE = COLS * ROWS;
const MARGIN = 50, QR = 300, PAD = 28, ZONE = 4;
const FONT = '"Be Vietnam Pro", sans-serif';

export const pageCount = (n: number) => Math.ceil(n / PER_PAGE);

/** Greedy word wrap; a single word wider than the line is cut by characters. `measure` = width in px. */
export function wrapLines(text: string, maxW: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let cur = '';
  const push = (s: string) => { if (s) lines.push(s); };
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next) <= maxW) { cur = next; continue; }
    push(cur); cur = '';
    let w = word;
    while (measure(w) > maxW && w.length > 1) {
      let k = w.length - 1;
      while (k > 1 && measure(w.slice(0, k)) > maxW) k--;
      push(w.slice(0, k)); w = w.slice(k);
    }
    cur = w;
  }
  push(cur);
  return lines;
}

/** Biggest font size (px) at which the name fits `maxLines` lines in `maxW`. */
export function fitName(name: string, maxW: number, maxLines: number, measureAt: (px: number) => (s: string) => number): { px: number; lines: string[] } {
  for (let px = 34; px >= 18; px -= 2) {
    const lines = wrapLines(name, maxW, measureAt(px));
    if (lines.length <= maxLines) return { px, lines };
  }
  return { px: 18, lines: wrapLines(name, maxW, measureAt(18)).slice(0, maxLines) };
}

export async function loadCardFonts() {
  await Promise.all(['600', '700'].map((w) => document.fonts.load(`${w} 30px "Be Vietnam Pro"`, 'Nguyễn Phạm Hoàng Bảo Ngọc')));
}

function drawQr(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  const q = encode(text, { ecc: 'M', border: 0 });
  const mod = Math.floor(size / (q.size + ZONE * 2));
  const full = mod * (q.size + ZONE * 2);
  const ox = x + Math.floor((size - full) / 2), oy = y + Math.floor((size - full) / 2);
  g.fillStyle = '#fff'; g.fillRect(ox, oy, full, full);
  g.fillStyle = '#000';
  for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size; c++) if (q.data[r]![c]) g.fillRect(ox + (c + ZONE) * mod, oy + (r + ZONE) * mod, mod, mod);
}

export interface CardJob { student: Student; token: string }

/** One A4 page for up to 8 cards. */
export function renderPage(className: string, jobs: CardJob[]): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = PAGE_W; cv.height = PAGE_H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, PAGE_W, PAGE_H);
  const cw = Math.floor((PAGE_W - MARGIN * 2) / COLS), ch = Math.floor((PAGE_H - MARGIN * 2) / ROWS);
  jobs.slice(0, PER_PAGE).forEach(({ student, token }, i) => {
    const x = MARGIN + (i % COLS) * cw, y = MARGIN + Math.floor(i / COLS) * ch;
    g.strokeStyle = '#9a9a9a'; g.lineWidth = 1; g.setLineDash([6, 6]);
    g.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
    g.setLineDash([]);
    drawQr(g, cardPayload(student.classId, student.id, token), x + PAD, y + Math.floor((ch - QR) / 2), QR);
    const tx = x + PAD + QR + 20, tw = cw - (tx - x) - PAD;
    g.fillStyle = '#444'; g.textBaseline = 'top'; g.font = `600 26px ${FONT}`;
    g.fillText(vi.card.cardClass(className), tx, y + PAD + 4, tw);
    const fit = fitName(student.name, tw, 6, (px) => { g.font = `700 ${px}px ${FONT}`; return (s) => g.measureText(s).width; });
    g.fillStyle = '#000'; g.font = `700 ${fit.px}px ${FONT}`;
    fit.lines.forEach((l, k) => g.fillText(l, tx, y + PAD + 52 + k * Math.round(fit.px * 1.3), tw));
  });
  return cv;
}

export const toBlob = (cv: HTMLCanvasElement) => new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'));
