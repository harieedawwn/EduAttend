// Old data (≤2.0): a class whose settings say mode 'scan' and one this device holds as myRole 'student' still open (no crash).
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/schema';
import { createClass } from '../../db/actions';
import type { Role } from '../../types/attendance';
import { cardsFor } from '../guide/cards';
import { SessionPage } from './SessionPage';

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof matchMedia;
});
beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); });
afterEach(cleanup);

async function open(role: Role, settings: object = {}) {
  const names = ['Nguyễn Phạm Hoàng Bảo Ngọc', 'Trần Minh Khoa'];
  const cls = await createClass('10A1', settings, names.map((name) => ({ name, group: 1 })));
  await db.classes.update(cls.id, { myRole: role });
  const { hook } = memoryLocation({ path: `/c/${cls.id}` });
  render(<Router hook={hook}><SessionPage /></Router>);
  await waitFor(() => expect(screen.getByText('Trần Minh Khoa')).toBeTruthy());
}

describe('old stored data', () => {
  it("opens a class with settings.mode 'scan' / 'group'", async () => { await open('owner', { mode: 'scan' }); cleanup(); await open('owner', { mode: 'group' }); });
  it("opens a class held as myRole 'student'", async () => { await open('student' as Role); });
  it("opens a class held as myRole 'group' (tổ trưởng, removed in 2.1)", async () => { await open('group' as Role); });
  it("the guide has cards for a stored 'student' / 'group' role", () => { expect(cardsFor('student' as Role).length).toBeGreaterThan(0); expect(cardsFor('group' as Role).length).toBeGreaterThan(0); });
});
