// "In thẻ QR": new tokens → A4 PNG pages → ONE save/share → only then the tokens are stored (qr.md §3, bugs-1.0 #9).
import { rotateCardTokens } from '../../db/actions';
import { newCardToken } from '../../lib/qr-crypto';
import { saveFiles, type SaveResult } from '../../platform/saveFile';
import type { Student } from '../../types/attendance';
import { loadCardFonts, PER_PAGE, renderPage, toBlob, type CardJob } from './renderCards';
import { vi } from '../../constants/vi';

export interface PrintResult { pages: number; result: SaveResult | 'none' }

/** Throws on a canvas/save failure (the caller shows vi.errors.saveFile). Cancelled / not saved → tokens stay as they were. */
export async function printCards(className: string, students: Student[], onPage?: (done: number, total: number) => void): Promise<PrintResult> {
  const list = students.filter((s) => !s.archived);
  if (!list.length) return { pages: 0, result: 'none' };
  const tokens = new Map(list.map((s) => [s.id, newCardToken()]));
  const jobs: CardJob[] = list.map((s) => ({ student: s, token: tokens.get(s.id)! }));
  await loadCardFonts();
  const total = Math.ceil(jobs.length / PER_PAGE);
  const safe = className.replace(/[^\p{L}\p{N}]+/gu, '-');
  const files = [];
  for (let p = 0; p < total; p++) { // render everything first
    files.push({ name: vi.students.pageName(safe, p + 1), blob: await toBlob(renderPage(className, jobs.slice(p * PER_PAGE, (p + 1) * PER_PAGE))) });
    onPage?.(p + 1, total);
  }
  const result = await saveFiles(files, vi.students.zipName(safe));
  if (result === 'saved' || result === 'shared') await rotateCardTokens(list.map((s) => s.id), tokens);
  return { pages: total, result };
}
