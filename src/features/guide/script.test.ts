import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRunner, GAP, TAP_AT, tap } from './script';

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(0); });
afterEach(() => { vi.useRealTimers(); });

function setup(length = 4000) {
  const log: [string, number][] = [];
  let resets = 0;
  const r = createRunner([
    { at: 0, do: () => log.push(['a', Date.now()]) },
    { at: 1200, do: () => log.push(['b', Date.now()]) },
    { at: 3900, do: () => log.push(['c', Date.now()]) },
  ], { length, reset: () => { resets++; } });
  return { r, log, resets: () => resets };
}

describe('createRunner', () => {
  it('loops 10 times without drift', () => {
    const { r, log, resets } = setup();
    r.play();
    vi.advanceTimersByTime(10 * (4000 + GAP) + 1);
    expect(r.cycles).toBe(10);
    expect(resets()).toBe(11); // once at creation, once per cycle
    for (let i = 0; i < 10; i++) {
      const base = i * (4000 + GAP);
      expect(log.slice(i * 3, i * 3 + 3)).toEqual([['a', base], ['b', base + 1200], ['c', base + 3900]]);
    }
  });

  it('pauses and resumes where it left off', () => {
    const { r, log } = setup();
    r.play();
    vi.advanceTimersByTime(1000);
    r.pause();
    vi.advanceTimersByTime(60_000);
    expect(log.map((x) => x[0])).toEqual(['a']);
    r.play();
    vi.advanceTimersByTime(200);
    expect(log.map((x) => x[0])).toEqual(['a', 'b']);
    expect(log[1]![1]).toBe(61_200);
  });

  it('reset starts the cycle over', () => {
    const { r, log, resets } = setup();
    r.play();
    vi.advanceTimersByTime(2000);
    r.reset();
    expect(resets()).toBe(2);
    vi.advanceTimersByTime(1200);
    expect(log.map((x) => x[0])).toEqual(['a', 'b', 'a', 'b']);
  });

  it('does nothing while paused, and play is idempotent', () => {
    const { r, log } = setup();
    vi.advanceTimersByTime(5000);
    expect(log).toEqual([]);
    r.play(); r.play();
    vi.advanceTimersByTime(0);
    expect(log.length).toBe(1);
    expect(r.running).toBe(true);
  });

  it('tap presses after the move and settle', () => {
    const calls: string[] = [];
    const [m, p] = tap(100, () => calls.push('move'), () => calls.push('press'), () => calls.push('act'));
    expect(m!.at).toBe(100);
    expect(p!.at).toBe(100 + TAP_AT);
    m!.do(); p!.do();
    expect(calls).toEqual(['move', 'press', 'act']);
  });
});
