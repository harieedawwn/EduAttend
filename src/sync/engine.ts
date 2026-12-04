// Sync client (data.md §4): outbox chunks of 40 → POST /sync → apply the pull → repeat while `more`.
// Never blocks a tap: everything here runs after the local write has already landed in IndexedDB.
import { create } from 'zustand';
import { db } from '../db/schema';
import { applyRemote, dropOp, setLostAccess } from '../db/actions';
import type { Op, SyncResponse } from '../types/attendance';
import { ApiError, HAS_API, call } from './api';
import { classKey } from '../crypto/store';
import { sealOp } from '../crypto/rows';
import type { KeyAnswer } from '../crypto/wrap';
import { answerKeyRequests, onNeedKey, openResponse, sendName } from './keys';
import { continueMigration, startMigration } from './migrate';

const CHUNK = 40;
const DEBOUNCE_MS = 1500;
const BACKOFF_MIN = 2000;
const BACKOFF_MAX = 5 * 60_000;

interface Fail { fails: number; nextAt: number; chunk: number }
const fails = new Map<string, Fail>();
const running = new Map<string, Promise<void>>();
const again = new Set<string>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();

interface UiState { sending: string[]; failing: string[] }
/** Read by the status pill. */
export const useSyncUi = create<UiState>(() => ({ sending: [], failing: [] }));
const mark = (key: keyof UiState, id: string, on: boolean) =>
  useSyncUi.setState((s) => ({ [key]: on ? [...new Set([...s[key], id])] : s[key].filter((x) => x !== id) }) as Partial<UiState>);

export const backoffDelay = (n: number) => Math.min(BACKOFF_MAX, BACKOFF_MIN * 2 ** Math.max(0, n - 1));

async function run(classId: string, force: boolean): Promise<void> {
  const cls = await db.classes.get(classId);
  if (!HAS_API || !cls?.token || cls.lostAccess) return;
  const f = fails.get(classId);
  if (!force && f && Date.now() < f.nextAt) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { mark('failing', classId, true); return; }
  mark('sending', classId, true);
  let last: SyncResponse | undefined;
  try {
    for (let page = 0; page < 500; page++) {
      const cur = (await db.classes.get(classId))!;
      const chunk = fails.get(classId)?.chunk ?? CHUNK;
      const ops: Op[] = (await db.outbox.where('classId').equals(classId).sortBy('createdAt')).slice(0, chunk);
      let res: SyncResponse;
      // P18: with the class key, personal fields leave encrypted (the outbox itself stays plain)
      const key = await classKey(classId);
      try {
        const sent = key ? await Promise.all(ops.map((o) => sealOp(key, o))) : ops;
        res = await call<SyncResponse>('POST', `/classes/${classId}/sync`, { token: cls.token, body: { cursor: cur.cursor, ops: sent, hasKey: !!key } });
      } catch (e) {
        if (e instanceof ApiError && e.code === 'need_key') {
          if (await onNeedKey(classId, cls.token, cls.myMemberId ?? '', (e.data.myKey as KeyAnswer | null) ?? null)) continue;
          break; // waiting for the owner device; local work goes on, nothing is lost
        }
        // A 400 means some op is malformed. Narrow the chunk until the poison op is alone, then drop it.
        if (e instanceof ApiError && e.status === 400 && ops.length) {
          if (ops.length === 1) { await dropOp(ops[0]!.opId, e.code); fails.set(classId, { fails: 0, nextAt: 0, chunk: CHUNK }); continue; }
          fails.set(classId, { fails: 0, nextAt: 0, chunk: Math.max(1, Math.floor(ops.length / 2)) });
          continue;
        }
        throw e;
      }
      res = await openResponse(classId, res);
      await applyRemote(classId, res, ops.map((o) => o.opId));
      last = res;
      const left = await db.outbox.where('classId').equals(classId).count();
      if (!res.more && left === 0) break;
    }
    if (last) await afterSync(classId, last);
    fails.delete(classId);
    mark('failing', classId, false);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
      await setLostAccess(classId, true); // "Mất quyền truy cập": stop syncing this class
      mark('failing', classId, false);
    } else {
      const n = (fails.get(classId)?.fails ?? 0) + 1;
      const wait = backoffDelay(n);
      fails.set(classId, { fails: n, nextAt: Date.now() + wait, chunk: fails.get(classId)?.chunk ?? CHUNK });
      mark('failing', classId, true);
      clearTimeout(retryTimers.get(classId));
      retryTimers.set(classId, setTimeout(() => void syncClass(classId), wait + 50));
    }
  } finally {
    mark('sending', classId, false);
  }
}

const migrateTries = new Map<string, number>();

/** P18 follow-ups of a full sync: owner migrates a 1.1 class, answers key requests; a pending name is sent. */
async function afterSync(classId: string, res: SyncResponse): Promise<void> {
  const cls = await db.classes.get(classId);
  if (!cls?.token) return;
  if (res.enc !== undefined && cls.enc !== res.enc) await db.classes.update(classId, { enc: res.enc, ...(res.enc ? {} : { keyWait: false }) });
  if (cls.keyWait && res.enc) await db.classes.update(classId, { keyWait: false });
  if (cls.myRole === 'owner' && res.enc === false) {
    const { useRecovery } = await import('./share');
    if (await startMigration(classId, useRecovery.getState().show) === 'started') await continueMigration(classId);
    again.add(classId); // pull the encrypted copies (or the key wait) on the next run
    return;
  }
  const tries = migrateTries.get(classId) ?? 0;
  if (cls.myRole === 'owner' && res.migrating && tries < 3 && await classKey(classId)) {
    migrateTries.set(classId, (await continueMigration(classId)) === 0 ? 0 : tries + 1); // a stuck row must not re-upload the class on every sync
  }
  if (res.keyRequests?.length) await answerKeyRequests(classId, cls.token, res.keyRequests);
  await sendName(classId);
}

/** One class, one run at a time; a request that arrives mid-run triggers one more run afterwards. */
export function syncClass(classId: string, force = false): Promise<void> {
  const cur = running.get(classId);
  if (cur) { again.add(classId); return cur; }
  const p = run(classId, force).catch(() => undefined);
  running.set(classId, p);
  void p.then(() => { running.delete(classId); if (again.delete(classId)) void syncClass(classId, force); });
  return p;
}

/** Resolves when no sync is running or queued (tests, "Gửi ngay" feedback). */
export async function settle(): Promise<void> {
  while (running.size) { await Promise.all([...running.values()]); await new Promise((r) => setTimeout(r, 0)); }
}

export async function syncAll(force = false): Promise<void> {
  if (!HAS_API) return;
  const all = await db.classes.toArray();
  await Promise.all(all.filter((c) => c.token && !c.lostAccess).map((c) => syncClass(c.id, force)));
}

let debounce: ReturnType<typeof setTimeout> | undefined;
/** 1.5 s after the last local change. */
export function scheduleSync() {
  if (!HAS_API) return;
  clearTimeout(debounce);
  debounce = setTimeout(() => void syncAll(), DEBOUNCE_MS);
}

let started = false;
/** App start, foreground, `online`, and every queued op (triggers: product.md §8). */
export function startSync() {
  if (started || !HAS_API) return;
  started = true;
  db.outbox.hook('creating', () => { scheduleSync(); });
  addEventListener('online', () => void syncAll(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void syncAll(true); });
  void syncAll(true);
}
