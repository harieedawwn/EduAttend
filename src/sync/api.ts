// Thin fetch wrapper for the Worker API (data.md §5). Never throws anything but ApiError.
export const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '').trim().replace(/\/+$/, '');
export const HAS_API = API_BASE !== '';

export class ApiError extends Error {
  /** status 0 = no connection / timeout; `data` = the whole error body (e.g. `myKey` with 409 need_key) */
  constructor(public status: number, public code: string, message: string, public data: Record<string, unknown> = {}) { super(message); }
}

/** Sync protocol this app speaks. "2" = reads end-to-end encrypted classes (spec v2 §3); the Worker
 * answers 426 to apps without it on encrypted classes. Independent of the app version number. */
export const PROTOCOL = '2.0';

let fetchImpl: typeof fetch | undefined; // tests inject a fake server
export const setFetch = (f: typeof fetch | undefined) => { fetchImpl = f; };

export interface CallOpts { token?: string; body?: unknown; timeoutMs?: number }

export async function call<T>(method: 'GET' | 'POST' | 'DELETE', path: string, o: CallOpts = {}): Promise<T> {
  const headers: Record<string, string> = { 'X-EA-Client': PROTOCOL };
  if (o.token) headers.Authorization = `Bearer ${o.token}`;
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), o.timeoutMs ?? 15_000);
  let res: Response;
  try {
    res = await (fetchImpl ?? fetch)(`${API_BASE}/api${path}`, { method, headers, signal: ctl.signal, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  } catch {
    throw new ApiError(0, 'network', '');
  } finally {
    clearTimeout(timer);
  }
  let data: unknown = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const e = (data ?? {}) as { error?: string; message?: string };
    throw new ApiError(res.status, e.error ?? 'error', e.message ?? '', (data ?? {}) as Record<string, unknown>);
  }
  return data as T;
}
