// P11 UI checks at 360 px: 6 tổ in the seat map and the list, a 100-character name, unknown routes.
import { expect, test, type Page } from '@playwright/test';
import { phone, skipGuide } from './helpers';

const LONG = 'Nguyễn Phạm Hoàng Bảo Ngọc '.repeat(4).trim().slice(0, 100); // 100 chars, full diacritics
const name = (g: number, i: number) => (g === 0 && i === 0 ? LONG : `Trần Thị Thanh Thảo ${g + 1}${i + 1}`);

async function sixGroups(p: Page) {
  await p.goto('/');
  const btn = (n: string) => p.getByRole('button', { name: n, exact: true });
  await btn('Giáo viên').click();
  await btn('1 lớp').click();
  await btn('Chạm nhanh').click();
  await btn('Sơ đồ bàn').click();
  await btn('THCS, THPT').click();
  await p.getByRole('textbox', { name: 'Tên lớp' }).fill('10A1');
  await p.getByRole('radio', { name: '6', exact: true }).first().click();
  for (let g = 0; g < 6; g++) {
    await p.getByRole('radio', { name: `Tổ ${g + 1}`, exact: true }).click();
    await btn('Dán danh sách').click();
    await p.getByRole('textbox', { name: 'Dán danh sách tổ' }).fill([0, 1, 2, 3, 4].map((i) => name(g, i)).join('\n'));
    await btn('Thêm 5 bạn').click();
  }
  await btn('Hoàn tất').click();
  await expect(p.getByRole('heading', { name: 'Mã khôi phục lớp' })).toBeVisible({ timeout: 20_000 });
  await btn('Xong').click();
  await expect(p).toHaveURL(/#\/c\/[^/]+$/);
  await skipGuide(p);
}

test('6 tổ at 360 px: Tổ 1 is reachable, the list does not overflow', async ({ browser }) => {
  const { page: p } = await phone(browser);
  await sixGroups(p);
  const head = p.locator('.desks-h', { hasText: 'Tổ 1' });
  await expect(head).toBeVisible();
  // #5: the first column starts inside the screen and the strip scrolls from Tổ 1
  const box = (await head.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(await p.locator('.map-scroll').evaluate((e) => e.scrollLeft)).toBe(0);
  expect(await p.locator('.map-scroll').evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true); // 6 × 72 px does not fit: scrolls
  await p.screenshot({ path: '.e2e/ui-map-360.png' });
  // #6: "Theo tổ" with the 100-character name stays inside 360 px
  await p.getByRole('radio', { name: 'Theo tổ' }).click();
  await expect(p.locator('.grp').first()).toBeVisible();
  const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
  const row = p.locator('.ck-row-n').first();
  expect(await row.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true); // ellipsis, not overflow
  await p.screenshot({ path: '.e2e/ui-list-360.png' });
});

test('unknown route goes back to a real URL', async ({ browser }) => {
  const { page: p } = await phone(browser);
  await p.goto('/#/khong-co-trang-nay');
  await expect(p).toHaveURL(/#\/$|\/$/);
});
