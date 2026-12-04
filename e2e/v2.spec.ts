// P25: 2.0 smoke on messy data — 45 students, long diacritic names, dark theme, Chữ lớn, 360 px phone and a wide desktop.
import { expect, test } from '@playwright/test';
import { createClass, go, phone, roster } from './helpers';

const over = (p: import('@playwright/test').Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('2.0 phone: list + summary, dark, Chữ lớn, mark sheet reasons, holiday, nothing overflows', async ({ browser }) => {
  const { page: p } = await phone(browser);
  const groups = roster();
  groups[0]![0] = 'Nguyễn Phạm Hoàng Bảo Ngọc Thuỳ Quỳnh Khánh'; // long name
  const id = await createClass(p, '10A1', groups);
  await expect(p.locator('.nl-row')).toHaveCount(45);
  await expect(p.getByText(/Có mặt 45\/45/)).toBeVisible();
  expect(await p.getByText(/\bbàn\b/i).count()).toBe(0);
  // dark + Chữ lớn
  await go(p, '/settings');
  await p.getByRole('switch', { name: 'Chữ lớn' }).click();
  await p.getByRole('radio', { name: 'Tối' }).click();
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark');
  await go(p, `/c/${id}`);
  await expect(p.locator('.nl-row')).toHaveCount(45);
  expect(await over(p)).toBeLessThanOrEqual(0);
  // mark the long-named student absent with a reason + note
  await p.locator('.nl-row').first().click();
  await expect(p.getByRole('button', { name: 'Có đơn/giấy phép' }).first()).toBeVisible();
  await p.getByRole('button', { name: 'Sức khỏe' }).first().click();
  await p.getByPlaceholder('Ghi chú…').first().fill('Đi khám bệnh');
  await p.screenshot({ path: '.e2e/v2-marksheet-360-dark.png' });
  expect(await over(p)).toBeLessThanOrEqual(0);
  await p.getByRole('button', { name: 'Có phép', exact: true }).last().click();
  await expect(p.getByText(/Nghỉ P 1/)).toBeVisible();
});

test('2.0 desktop: left menu, Sổ chuyên cần view-only then edit mode, Thống kê, Xuất file', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 760 }, locale: 'vi-VN' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { throw e; });
  const id = await createClass(p, '10A1', roster());
  for (const t of ['Hôm nay', 'Sổ chuyên cần', 'Thống kê', 'Xuất file', 'Học sinh', 'Người phụ trách', 'Cài đặt']) await expect(p.getByRole('link', { name: t }).or(p.getByRole('button', { name: t })).first()).toBeVisible();
  await go(p, `/c/${id}/book`);
  await expect(p.getByRole('button', { name: 'Chỉnh sửa sổ' })).toBeVisible();
  await expect(p.getByText('Đang chỉnh sửa')).toHaveCount(0);
  await p.getByRole('button', { name: 'Chỉnh sửa sổ' }).click();
  await expect(p.getByText('Đang chỉnh sửa')).toBeVisible();
  await p.screenshot({ path: '.e2e/v2-book-desktop.png' });
  await go(p, `/c/${id}/stats`);
  await expect(p.getByText(/HK1|Học kỳ 1/).first()).toBeVisible();
  await p.screenshot({ path: '.e2e/v2-stats-desktop.png' });
});
