// Measures what one school day of one class costs on the Workers Free plan (rows read/written are what
// D1 bills; requests = Worker invocations). Also a regression guard: fails if a change makes a day much costlier.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import worker from '../src/index';
import { hlc, invite, makeClass, markOp, sid } from './helpers';

type Tot = { req: number; read: number; written: number };
function meter(db: D1Database, tot: Tot): D1Database {
  const add = (m?: { rows_read?: number; rows_written?: number }) => { tot.read += m?.rows_read ?? 0; tot.written += m?.rows_written ?? 0; };
  const wrap = (s: D1PreparedStatement): D1PreparedStatement => new Proxy(s, {
    get(t, k) {
      if (k === '__raw') return t;
      if (k === 'bind') return (...a: unknown[]) => wrap(t.bind(...a));
      if (k === 'first') return async (col?: string) => { const r = await t.all(); add(r.meta); const row = r.results[0] as Record<string, unknown> | undefined; return row == null ? null : col ? row[col] : row; };
      if (k === 'all' || k === 'run') return async () => { const r = await t[k](); add(r.meta); return r; };
      const v = Reflect.get(t, k); return typeof v === 'function' ? v.bind(t) : v;
    },
  });
  return new Proxy(db, {
    get(t, k) {
      if (k === 'prepare') return (q: string) => wrap(t.prepare(q));
      if (k === 'batch') return async (st: D1PreparedStatement[]) => { const r = await t.batch(st.map((x) => (x as unknown as { __raw?: D1PreparedStatement }).__raw ?? x)); r.forEach((x) => add(x.meta)); return r; };
      const v = Reflect.get(t, k); return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}

let ip = 0;
function client(tot: Tot) {
  const e = { ...env, DB: meter(env.DB, tot) };
  return async (method: string, path: string, body?: unknown, token?: string) => {
    tot.req++;
    const h: Record<string, string> = { 'CF-Connecting-IP': `10.9.${(ip >> 8) & 255}.${ip++ & 255}`, 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    const res = await worker.fetch(new Request('https://api.test' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }), e as typeof env);
    const t = await res.text(); return { status: res.status, body: t ? JSON.parse(t) : null };
  };
}

let clock = 2_000_000;
const tick = () => hlc(clock++, 'devx');
const sessionOp = (classId: string, id: string, status: 'open' | 'closed', mode = 'tap') => ({
  opId: crypto.randomUUID(), classId, createdAt: Date.now(), kind: 'session',
  session: { id, classId, date: id.split(':')[1], slot: id.split(':')[2], mode, status, ...(status === 'closed' ? { closedAt: Date.now(), closedBy: 'x' } : {}), hlc: tick() },
});

async function day(kind: 'tap' | 'group' | 'scan', date: string) {
  const setupTot: Tot = { req: 0, read: 0, written: 0 };
  const call0 = client(setupTot);
  const c = makeClass(45);
  const created = await call0('POST', '/api/classes', { cls: c.cls, students: c.students });
  const owner = created.body.token as string;
  type Dev = { token: string; cursor: number };
  const devs: Dev[] = [{ token: owner, cursor: 0 }];
  const join = async (role: 'class' | 'group', g?: number) => {
    const code = await invite(c.classId, owner, role, g);
    const r = await call0('POST', '/api/join', { code, name: 'Cán sự' });
    devs.push({ token: r.body.token, cursor: 0 });
  };
  if (kind === 'group') { await join('class'); for (let g = 1; g <= 4; g++) await join('group', g); }
  for (const d of devs) { const r = await call0('POST', `/api/classes/${c.classId}/sync`, { cursor: 0, ops: [] }, d.token); d.cursor = r.body.cursor; }

  const tot: Tot = { req: 0, read: 0, written: 0 };
  const call = client(tot);
  const sync = async (d: Dev, ops: unknown[] = []) => { const r = await call('POST', `/api/classes/${c.classId}/sync`, { cursor: d.cursor, ops }, d.token); expect(r.status).toBe(200); d.cursor = r.body.cursor; };
  const st = c.students;
  for (const slot of ['S', 'C']) {
    const s = sid(c.classId, date, slot);
    for (const d of devs) { await sync(d); await sync(d); await sync(d); }          // ~3 opens / foregrounds per device per buổi
    if (kind === 'tap') {
      await sync(devs[0]!, [sessionOp(c.classId, s, 'open'), markOp(c.classId, s, st[1]!.id, 'abs_ex', tick()), markOp(c.classId, s, st[2]!.id, 'abs_unex', tick())]);
      await sync(devs[0]!, [markOp(c.classId, s, st[3]!.id, 'late_unex', tick(), { time: '07:12' }), markOp(c.classId, s, st[4]!.id, 'late_ex', tick(), { time: '07:20' })]);
      await sync(devs[0]!, [markOp(c.classId, s, st[2]!.id, 'abs_ex', tick())]);    // a correction
      await sync(devs[0]!, [sessionOp(c.classId, s, 'closed')]);
    } else if (kind === 'group') {
      await sync(devs[1]!, [sessionOp(c.classId, s, 'open')]);
      for (let g = 1; g <= 4; g++) {
        const mine = st.filter((x) => x.group === g);
        await sync(devs[1 + g]!, [markOp(c.classId, s, mine[0]!.id, 'abs_ex', tick()), markOp(c.classId, s, mine[1]!.id, 'late_unex', tick(), { time: '07:10' }),
          { opId: crypto.randomUUID(), classId: c.classId, createdAt: Date.now(), kind: 'groupDone', groupDone: { sessionId: s, group: g, classId: c.classId, done: true, by: 'x', at: Date.now(), hlc: tick() } }]);
      }
      for (let i = 0; i < 18; i++) { await sync(devs[0]!); await sync(devs[1]!); } // 3 min of the 10 s review poll on two screens
      await sync(devs[1]!, [sessionOp(c.classId, s, 'closed')]);
    } else {
      const scanned = st.slice(0, 42).map((x) => markOp(c.classId, s, x.id, 'present', tick(), { source: 'scan' }));
      await sync(devs[0]!, [sessionOp(c.classId, s, 'open', 'scan')]);
      for (let i = 0; i < scanned.length; i += 4) await sync(devs[0]!, scanned.slice(i, i + 4)); // debounced bursts while scanning
      await sync(devs[0]!, [markOp(c.classId, s, st[43]!.id, 'abs_ex', tick()), markOp(c.classId, s, st[44]!.id, 'abs_unex', tick()), sessionOp(c.classId, s, 'closed', 'scan')]);
    }
  }
  if (kind === 'scan') tot.req += 45 * 2; // students opening their card (GET /me) — read-only, ~2 rows each
  if (kind === 'scan') tot.read += 45 * 2 * 40;
  return tot;
}

describe('quota per class per school day', () => {
  it.each(['tap', 'group', 'scan'] as const)('%s', async (kind) => {
    const t = await day(kind, '2026-12-03');
    const cap = Math.floor(Math.min(100_000 / t.req, 5_000_000 / Math.max(1, t.read), 100_000 / Math.max(1, t.written)));
    console.log(`QUOTA ${kind}: requests=${t.req} rows_read=${t.read} rows_written=${t.written} -> classes/day≈${cap}`);
    expect(t.written).toBeLessThanOrEqual({ tap: 50, group: 100, scan: 330 }[kind]); // P16 budget (was 74 / 150 / 484)
  });
});
