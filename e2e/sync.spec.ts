// data.md §4–6 end to end: three phones, one class, a real Worker. Proves P06's first Done-when.
import { expect, test } from '@playwright/test';
import { absentNames, createClass, go, join, makeInvite, markAbsent, phone, roster, seatStates, sendNow } from './helpers';

test('three phones converge; offline edits arrive; revoke cuts a phone off', async ({ browser }) => {
  const groups = roster();
  const [t, l, g2] = [await phone(browser), await phone(browser), await phone(browser)];

  // Teacher: class of 45 → shared → two invites → both leaders join
  const id = await createClass(t.page, '10A1 Chuyên Toán', groups);
  const lCode = await makeInvite(t.page, id, 'Quản lý cả lớp');
  const gCode = await makeInvite(t.page, id, 'Quản lý Tổ 2');
  expect(await join(l.page, lCode, 'Lớp trưởng Hoàng Bảo Ngọc')).toBe(id);
  expect(await join(g2.page, gCode, 'Tổ trưởng Tổ 2')).toBe(id);
  await go(t.page, `/c/${id}`);

  // Same session: teacher 2, lớp trưởng 1, tổ trưởng 2 (tổ 2 only)
  const tNames = [groups[0]![0]!, groups[0]![1]!];
  const lName = groups[2]![0]!;
  const gNames = [groups[1]![0]!, groups[1]![1]!];
  for (const n of tNames) await markAbsent(t.page, n);
  await markAbsent(l.page, lName);
  for (const n of gNames) await markAbsent(g2.page, n);
  // tổ trưởng 2 never sees a tổ 3 student, so cannot mark one
  await expect(g2.page.locator('button.seat', { hasText: groups[2]![1]!.split(' ').pop()! }).filter({ hasText: /^$/ })).toHaveCount(0);
  const g2Seen = await seatStates(g2.page);
  for (const n of groups[2]!) expect(g2Seen[n]).toBeUndefined();
  expect(Object.keys(g2Seen).sort()).toEqual([...groups[1]!].sort());

  // everyone sends once; then teacher and lớp trưởng pull once more
  await sendNow(g2.page, id); await sendNow(l.page, id); await sendNow(t.page, id);
  await sendNow(l.page, id); await sendNow(g2.page, id);
  const all = [...tNames, lName, ...gNames].sort();
  const ts = await seatStates(t.page), ls = await seatStates(l.page), gs = await seatStates(g2.page);
  expect(absentNames(ts)).toEqual(all);
  expect(ls).toEqual(ts);
  for (const [n, s] of Object.entries(gs)) expect(s).toBe(ts[n]);

  // Offline: lớp trưởng marks 3 in airplane mode, reconnects → teacher sees them after one sync
  await l.ctx.setOffline(true);
  const offNames = [groups[3]![0]!, groups[3]![1]!, groups[3]![2]!];
  for (const n of offNames) await markAbsent(l.page, n);
  await go(l.page, '/settings');
  await expect(l.page.getByText(/3 thay đổi chờ gửi/)).toBeVisible();
  await l.ctx.setOffline(false);
  await sendNow(l.page, id);
  await sendNow(t.page, id);
  expect(absentNames(await seatStates(t.page))).toEqual([...all, ...offNames].sort());

  // Revoke tổ trưởng 2: its next sync says so and its new mark never reaches the teacher
  await go(t.page, `/c/${id}/people`);
  await t.page.locator('.row', { hasText: 'Tổ trưởng Tổ 2' }).getByRole('button', { name: 'Thu hồi quyền' }).click();
  await t.page.locator('.sheet, [role="dialog"]').getByRole('button', { name: 'Thu hồi quyền' }).click();
  await expect(t.page.getByText('Đã thu hồi')).toBeVisible();
  const late = groups[1]![5]!;
  await markAbsent(g2.page, late);
  await go(g2.page, '/settings');
  const send = g2.page.getByRole('button', { name: 'Gửi ngay', exact: true });
  if (await send.isVisible()) await send.click();
  await expect(g2.page.getByText('Mất quyền truy cập lớp này').first()).toBeVisible({ timeout: 20_000 });
  await sendNow(t.page, id);
  expect((await seatStates(t.page))[late]).toBe('present');
});
