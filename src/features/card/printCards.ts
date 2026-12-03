// "In thẻ QR": new token per student → A4 PNG pages → saveFile() each page (qr.md §3).
import { rotateCardTokens } from '../../db/actions';
import { saveFile } from '../../platform/saveFile';
import type { Student } from '../../types/attendance';
import { loadCardFonts, PER_PAGE, renderPage, toBlob, type CardJob } from './renderCards';
import { vi } from '../../constants/vi';

/** Returns the number of pages saved. Throws on a canvas/save failure (the caller shows vi.errors.saveFile). */
export async function printCards(className: string, students: Student[], onPage?: (done: number, total: number) => void): Promise<number> {
  const fresh = await rotateCardTokens(students.map((s) => s.id));
  const jobs: CardJob[] = fresh.map((s) => ({ student: s, token: s.cardToken! }));
  if (!jobs.length) return 0;
  await loadCardFonts();
  const total = Math.ceil(jobs.length / PER_PAGE);
  for (let p = 0; p < total; p++) {
    const blob = await toBlob(renderPage(className, jobs.slice(p * PER_PAGE, (p + 1) * PER_PAGE)));
    await saveFile(vi.students.pageName(className.replace(/[^\p{L}\p{N}]+/gu, '-'), p + 1), blob, 'image/png');
    onPage?.(p + 1, total);
  }
  return total;
}
