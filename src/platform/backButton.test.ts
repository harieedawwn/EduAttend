import { describe, expect, it, vi as vitest } from 'vitest';
import { closeTopSheet, handleBack, pushSheet, sheetDepth } from './backButton';

const env = (o: Partial<Parameters<typeof handleBack>[0]> = {}) => ({ atHome: false, canGoBack: true, goBack: vitest.fn(), minimize: vitest.fn(), ...o });

describe('back button (bugs-1.0 #18)', () => {
  it('closes the top sheet first, newest first', () => {
    const closed: string[] = [];
    // like the real Sheet: closing it makes its effect cleanup pop it
    const a: () => void = pushSheet(() => { closed.push('a'); a(); });
    const b: () => void = pushSheet(() => { closed.push('b'); b(); });
    const e = env();
    expect(handleBack(e)).toBe('sheet');
    expect(handleBack(e)).toBe('sheet');
    expect(closed).toEqual(['b', 'a']);
    expect(e.goBack).not.toHaveBeenCalled();
    expect(sheetDepth()).toBe(0);
  });
  it('a sheet that closed itself is removed from the stack', () => {
    const off = pushSheet(() => undefined);
    expect(sheetDepth()).toBe(1);
    off();
    expect(sheetDepth()).toBe(0);
    expect(closeTopSheet()).toBe(false);
  });
  it('no sheet: goes back in history', () => {
    const e = env();
    expect(handleBack(e)).toBe('history');
    expect(e.goBack).toHaveBeenCalledOnce();
  });
  it('on Home: minimises instead of exiting', () => {
    const e = env({ atHome: true });
    expect(handleBack(e)).toBe('minimize');
    expect(e.minimize).toHaveBeenCalledOnce();
    expect(e.goBack).not.toHaveBeenCalled();
  });
  it('nothing to go back to: minimise', () => {
    const e = env({ canGoBack: false });
    expect(handleBack(e)).toBe('minimize');
  });
});
