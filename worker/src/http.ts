import type { Ctx } from './types';

export const VERSION = '1.0.0';

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export const E = {
  badRequest: (m = 'Dữ liệu gửi lên không hợp lệ.') => new HttpError(400, 'bad_request', m),
  tooMany: () => new HttpError(400, 'too_many_ops', 'Mỗi lần đồng bộ tối đa 40 thay đổi.'),
  unauthorized: () => new HttpError(401, 'unauthorized', 'Phiên đăng nhập không hợp lệ.'),
  revoked: () => new HttpError(401, 'revoked', 'Bạn đã bị thu hồi quyền truy cập lớp này.'),
  forbidden: () => new HttpError(403, 'forbidden', 'Bạn không có quyền thực hiện thao tác này.'),
  notFound: (m = 'Không tìm thấy.') => new HttpError(404, 'not_found', m),
  invalidCode: () => new HttpError(404, 'invalid_code', 'Mã không đúng hoặc đã hết hạn.'),
  deviceTaken: () => new HttpError(409, 'device_taken', 'Thiết bị này đã được dùng cho học sinh khác trong lớp.'),
  alreadyActivated: () => new HttpError(409, 'already_activated', 'Học sinh này đã kích hoạt trên một thiết bị. Hãy dùng "Đổi máy".'),
  classExists: () => new HttpError(409, 'class_exists', 'Lớp này đã tồn tại trên máy chủ.'),
  rateLimited: () => new HttpError(429, 'rate_limited', 'Thử quá nhiều lần, vui lòng đợi một phút.'),
};

const ALLOWED_ORIGINS = new Set([
  'https://harieedawwn.github.io',
  'https://localhost', // Capacitor
  'app://eduattend', // Electron
  'http://localhost:5173', // dev
]);

/** Any port on localhost / 127.0.0.1: local dev and tests only, no real user lives there. */
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

export function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin || !(ALLOWED_ORIGINS.has(origin) || LOCAL_ORIGIN.test(origin))) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}

const MAX_BODY = 512 * 1024;

export async function readJson(c: Ctx): Promise<Record<string, unknown>> {
  const text = await c.req.text();
  if (text.length > MAX_BODY) throw E.badRequest();
  let v: unknown;
  try { v = JSON.parse(text); } catch { throw E.badRequest(); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw E.badRequest();
  return v as Record<string, unknown>;
}
