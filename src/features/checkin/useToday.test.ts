import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi as vitest } from 'vitest';
import { useToday } from './useToday';

beforeEach(() => { vitest.useFakeTimers(); vitest.setSystemTime(new Date(2026, 11, 3, 23, 58)); });
afterEach(() => vitest.useRealTimers());

describe('useToday (bugs-1.0 #15)', () => {
  it('moves to the next day after midnight and tells the caller once', () => {
    const rolled: string[][] = [];
    const { result } = renderHook(() => useToday((a, b) => rolled.push([a, b])));
    expect(result.current).toBe('2026-12-03');
    act(() => { vitest.setSystemTime(new Date(2026, 11, 4, 0, 1)); vitest.advanceTimersByTime(60_000); });
    expect(result.current).toBe('2026-12-04');
    act(() => { vitest.advanceTimersByTime(120_000); });
    expect(rolled).toEqual([['2026-12-03', '2026-12-04']]);
  });
  it('re-reads when the window gets focus again', () => {
    const { result } = renderHook(() => useToday());
    act(() => { vitest.setSystemTime(new Date(2026, 11, 5, 8, 0)); window.dispatchEvent(new Event('focus')); });
    expect(result.current).toBe('2026-12-05');
  });
});
