// Helpers that drive the real UI: every "phone" is its own browser context (own IndexedDB).
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

const HO = ['Nguyễn', 'Phạm', 'Trần', 'Lê', 'Hoàng', 'Đặng', 'Vũ', 'Bùi', 'Đỗ'];
const DEM = ['Thị', 'Văn', 'Hoàng', 'Phạm', 'Ngọc', 'Quốc', 'Thuỳ', 'Minh', 'Đức'];
const DEM2 = ['Bảo', 'Thảo', 'Quỳnh', 'Khánh', 'Tuấn', 'Phương', 'Gia', 'Thiên', 'Yến'];
const TEN = ['Ngọc', 'Anh', 'Huyền', 'Trường', 'Nhung', 'Quyên', 'Dũng', 'Hiếu', 'Vy', 'Lâm', 'Châu', 'Khôi', 'Uyên', 'Nghĩa', 'Tâm'];

/** 45 unique 4-word names (so no name is a prefix of another), split into 4 tổ of 12/11/11/11. */
export function roster(): string[][] {
  const all: string[] = [];
  for (let i = 0; i < 45; i++) all.push(`${HO[i % 9]} ${DEM[(i * 2 + 1) % 9]} ${DEM2[(i * 4 + (i >> 3)) % 9]} ${TEN[i % 15]}`);
  expect(new Set(all).size).toBe(45);
  const sizes = [12, 11, 11, 11];
  let at = 0;
  return sizes.map((n) => { const g = all.slice(at, at + n); at += n; return g; });
}

export interface Phone { ctx: BrowserContext; page: Page }
export async function phone(browser: Browser): Promise<Phone> {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: 'vi-VN' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { throw e; });
  return { ctx, page };
}

const btn = (p: Page, name: string, exact = true) => p.getByRole('button', { name, exact });

/** The quick guide opens once per role on the first class screen (P14): close it with Bỏ qua. */
export async function skipGuide(p: Page) {
  const skip = p.locator('.gd').getByRole('button', { name: 'Bỏ qua', exact: true });
  await expect(skip).toBeVisible({ timeout: 10_000 });
  await skip.click();
  await expect(p.locator('.gd')).toHaveCount(0);
}
export const go = async (p: Page, hash: string) => { await p.evaluate((h) => { location.hash = h; }, hash); };

/** Teacher path: onboarding → class with 4 tổ and the whole roster → recovery sheet closed. Returns the class id. */
export async function createClass(p: Page, name: string, groups: string[][]): Promise<string> {
  await p.goto('/');
  await btn(p, 'Giáo viên').click();
  await btn(p, '1 lớp').click();
  await btn(p, 'Chạm nhanh').click();
  await btn(p, 'THCS, THPT').click();
  await p.getByRole('textbox', { name: 'Tên lớp' }).fill(name);
  for (let g = 0; g < groups.length; g++) {
    await p.getByRole('radio', { name: `Tổ ${g + 1}`, exact: true }).click();
    await btn(p, 'Dán danh sách').click();
    await p.getByRole('textbox', { name: 'Dán danh sách tổ' }).fill(groups[g]!.join('\n'));
    await btn(p, `Thêm ${groups[g]!.length} bạn`).click();
  }
  await expect(p.getByText('45 bạn', { exact: true })).toBeVisible();
  await btn(p, 'Hoàn tất').click();
  await expect(p.getByRole('heading', { name: 'Mã khôi phục lớp' })).toBeVisible({ timeout: 20_000 });
  await btn(p, 'Xong').click();
  await expect(p).toHaveURL(/#\/c\/[^/]+$/);
  await skipGuide(p);
  return /#\/c\/([^/]+)$/.exec(p.url())![1]!;
}

/** Owner: invite code for a role label ("Quản lý cả lớp", "Quản lý Tổ 2"…). */
export async function makeInvite(p: Page, classId: string, role: string): Promise<string> {
  await go(p, `/c/${classId}/people`);
  await btn(p, 'Tạo mã mời').click();
  await btn(p, role).click();
  const sheet = p.getByRole('dialog', { name: 'Mã mời' });
  await expect(sheet.locator('.pp-code')).toHaveText(/\w{4}-\w{4}/);
  const code = (await sheet.locator('.pp-code').innerText()).replace(/[^A-Za-z0-9]/g, '');
  await p.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  return code;
}

export async function join(p: Page, code: string, name: string): Promise<string> {
  await p.goto('/');
  await btn(p, 'Ban cán sự').click();
  await p.getByRole('textbox', { name: 'Nhập mã mời' }).fill(code);
  await p.getByRole('textbox', { name: 'Tên của bạn' }).fill(name);
  await btn(p, 'Vào lớp').click();
  await expect(p).toHaveURL(/#\/c\/[^/]+$/, { timeout: 20_000 });
  await skipGuide(p);
  return /#\/c\/([^/]+)$/.exec(p.url())![1]!;
}

const row = (p: Page, name: string) => p.locator('.nl-row').filter({ has: p.locator('.nl-name', { hasText: new RegExp(`^${name}$`) }) });

/** One exception: tap the row → "Không phép" under Nghỉ học. */
export async function markAbsent(p: Page, name: string) {
  await row(p, name).click();
  await p.locator('.mk-pair .b-unex').last().click();
  await expect(row(p, name).locator('.chip')).toHaveAttribute('data-s', 'abs_unex');
}

/** Settings → "Gửi ngay" once, wait until the row says everything went out; then back to the class. */
export async function sendNow(p: Page, classId: string) {
  await go(p, '/settings');
  // "Đã gửi hết" can show before the pull lands, so wait for the sync round-trip itself
  const done = p.waitForResponse((r) => r.url().includes('/sync') && r.request().method() === 'POST');
  await btn(p, 'Gửi ngay').click();
  expect((await done).status()).toBeLessThan(500);
  await expect(p.getByText('Đã gửi hết')).toBeVisible({ timeout: 20_000 });
  await go(p, `/c/${classId}`);
}

/** name → data-s for every row on screen ("present" when the row has no chip). */
export async function seatStates(p: Page): Promise<Record<string, string>> {
  await expect(p.locator('.nl-row').first()).toBeVisible();
  return p.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>('.nl-row')]
    .map((b) => [b.querySelector('.nl-name')?.textContent ?? '', b.querySelector<HTMLElement>('.chip')?.dataset.s ?? 'present'])));
}
export const absentNames = (s: Record<string, string>) => Object.keys(s).filter((k) => s[k] !== 'present').sort();
