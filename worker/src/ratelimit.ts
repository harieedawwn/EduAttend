import { E } from './http';

const LIMIT = 20;
const WINDOW_MS = 60_000;
const hits = new Map<string, { n: number; reset: number }>();

/** In-memory per-isolate limiter: a speed bump for guessing, not a hard guarantee. */
export function rateLimit(key: string, now: number): void {
  if (hits.size > 2000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.reset <= now) { hits.set(key, { n: 1, reset: now + WINDOW_MS }); return; }
  if (++h.n > LIMIT) throw E.rateLimited();
}
