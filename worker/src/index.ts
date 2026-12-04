import { classesRoutes } from './routes';
import { ensureSchema } from './db';
import { corsHeaders, E, HttpError, json } from './http';
import { rateLimit } from './ratelimit';
import type { Ctx, Env } from './types';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(req.headers.get('Origin'));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      const url = new URL(req.url);
      const hit = classesRoutes.find((r) => r.method === req.method && r.re.test(url.pathname));
      if (!hit) throw E.notFound('Không tìm thấy đường dẫn.');
      const m = hit.re.exec(url.pathname)!;
      const c: Ctx = {
        req, env, now: Date.now(),
        ip: req.headers.get('CF-Connecting-IP') ?? 'unknown',
        params: Object.fromEntries(hit.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])),
      };
      if (hit.limited) rateLimit(`${hit.method} ${hit.path}:${c.ip}`, c.now);
      if (hit.path !== '/api/health') await ensureSchema(env.DB);
      const out = await hit.handler(c);
      return out instanceof Response ? out : json(out, 200, cors);
    } catch (e) {
      if (e instanceof HttpError) return json({ ...e.extra, error: e.code, message: e.message }, e.status, cors);
      console.error(e);
      return json({ error: 'server_error', message: 'Máy chủ gặp lỗi, vui lòng thử lại sau.' }, 500, cors);
    }
  },
} satisfies ExportedHandler<Env>;
