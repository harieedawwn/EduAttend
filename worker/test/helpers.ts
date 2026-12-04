import { env } from 'cloudflare:workers';
import worker from '../src/index';

let n = 0;
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (x) => B32[x & 31]).join('');
export const hlc = (ms: number, dev = 'dev1') => `${ms.toString(36).padStart(9, '0')}.${'000'}.${dev}`;

export interface Res { status: number; body: any }

/** Each call gets its own fake IP unless one is given, so the in-memory limiter never interferes. */
export async function api(method: string, path: string, body?: unknown, token?: string, opts: { ip?: string; origin?: string; client?: string } = {}): Promise<Res> {
  const headers: Record<string, string> = { 'CF-Connecting-IP': opts.ip ?? `10.0.0.${++n}` };
  if (opts.client) headers['X-EA-Client'] = opts.client;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.origin) headers.Origin = opts.origin;
  const res = await worker.fetch(new Request('https://api.test' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const NAMES = ['Nguyễn Phạm Hoàng Bảo Ngọc', 'Trần Thị Thanh Thảo', 'Lê Văn Đức', 'Phạm Quỳnh Anh', 'Đặng Ngọc Ánh'];

export function makeClass(count = 45) {
  const classId = rid();
  const students = Array.from({ length: count }, (_, i) => ({
    id: rid(), classId, name: `${NAMES[i % NAMES.length]} ${i < 5 ? '' : i}`.trim(), group: (i % 4) + 1, order: i, seat: { col: i % 4, row: Math.floor(i / 4), pos: 0 },
    archived: false, hlc: hlc(1_000_000 + i),
  }));
  const cls = { id: classId, name: '10A1', settings: { mode: 'tap', view: 'map', groups: 4 }, createdAt: 1700000000000, hlc: hlc(1_000_000) };
  return { classId, students, cls };
}

export async function setup(count = 45) {
  const c = makeClass(count);
  const r = await api('POST', '/api/classes', { cls: c.cls, students: c.students });
  if (r.status !== 200) throw new Error('setup failed ' + JSON.stringify(r.body));
  return { ...c, token: r.body.token as string, memberId: r.body.memberId as string, recoveryCode: r.body.recoveryCode as string };
}

export async function invite(classId: string, token: string, role: 'owner' | 'class' | 'group', group?: number) {
  const r = await api('POST', `/api/classes/${classId}/invites`, { role, group, label: 'test' }, token);
  return r.body.code as string;
}

export async function joinAs(classId: string, ownerToken: string, role: 'owner' | 'class' | 'group', group?: number) {
  const code = await invite(classId, ownerToken, role, group);
  const r = await api('POST', '/api/join', { code, name: 'Trần Văn Tổ' });
  return r;
}

export const markOp = (classId: string, sessionId: string, studentId: string, status: string, h: string, extra: object = {}) => ({
  opId: crypto.randomUUID(), classId, createdAt: Date.now(), kind: 'mark',
  mark: { sessionId, studentId, classId, date: sessionId.split(':')[1], status, by: 'x', source: 'tap', hlc: h, ...extra },
});

export const sync = (classId: string, token: string, ops: unknown[] = [], cursor = 0) =>
  api('POST', `/api/classes/${classId}/sync`, { cursor, ops }, token);

export const sid = (classId: string, date = '2026-12-03', slot = 'S') => `${classId}:${date}:${slot}`;
