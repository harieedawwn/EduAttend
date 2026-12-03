// Every demo loops 10 times without drift: the screen at the same point of each cycle is identical,
// and every finger target exists when the finger goes for it.
import { act, cleanup, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi as vitest } from 'vitest';
import { GAP } from '../script';
import type { DemoCtx } from './kit';
import * as Mark from './MarkDemo';
import * as Undo from './UndoDemo';
import * as Close from './CloseDemo';
import * as GroupDone from './GroupDoneDemo';
import * as Share from './ShareDemo';
import * as Offline from './OfflineDemo';
import * as Card from './CardDemo';

const DEMOS: [string, ComponentType<{ ctx: DemoCtx }>, number][] = [
  ['mark', Mark.MarkDemo, Mark.LENGTH], ['undo', Undo.UndoDemo, Undo.LENGTH], ['close', Close.CloseDemo, Close.LENGTH],
  ['groupDone', GroupDone.GroupDoneDemo, GroupDone.LENGTH], ['share', Share.ShareDemo, Share.LENGTH],
  ['offline', Offline.OfflineDemo, Offline.LENGTH], ['card', Card.CardDemo, Card.LENGTH],
];

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof matchMedia;
});
beforeEach(() => { vitest.useFakeTimers(); });
afterEach(() => { cleanup(); vitest.useRealTimers(); });

// What a person can see. A closed sheet keeps its last student while it slides away, and the Count keeps its
// "animate" class after its first change: that is the real components, not drift.
const html = (el: HTMLElement) => {
  const c = el.cloneNode(true) as HTMLElement;
  c.querySelectorAll('.sheet[aria-hidden="true"]').forEach((s) => s.remove());
  // "Đi trễ lúc 13:32" shows the real clock, which the fake timers move on between cycles: not drift.
  return c.innerHTML.replace(/ count-n-anim/g, '').replace(/\b\d{2}:\d{2}\b/g, 'hh:mm');
};

describe.each(DEMOS)('demo %s', (_, Demo, length) => {
  it('loops 10 times cleanly', async () => {
    const targets: (Element | null)[] = [];
    const ptr = { moveTo: (el: Element | null) => targets.push(el), press: () => {}, hide: () => {} };
    const { container } = render(<Demo ctx={{ active: true, still: false, ptr, exit: () => {} }} />);
    const cycle = length + GAP;
    const probes = [10, 1000, Math.round(length / 2), length - 10];
    const first: string[] = [];
    for (let c = 0; c <= 10; c++) {
      for (const [i, t] of probes.entries()) {
        await act(async () => { vitest.advanceTimersByTime(c * cycle + t - (Date.now() - start)); });
        if (c === 0) first.push(html(container)); else expect(html(container), `cycle ${c} at ${t} ms`).toBe(first[i]);
      }
    }
    expect(targets.every(Boolean)).toBe(true);
    expect(targets.length % 11).toBe(0);
    if (Demo !== Card.CardDemo) expect(targets.length).toBeGreaterThan(0);
    expect(new Set(first).size).toBeGreaterThan(1); // it really moves
  });
  it('still mode renders without a finger or timers', () => {
    const ptr = { moveTo: vitest.fn(), press: vitest.fn(), hide: () => {} };
    render(<Demo ctx={{ active: false, still: true, ptr, exit: () => {} }} />);
    vitest.advanceTimersByTime(20_000);
    expect(ptr.moveTo).not.toHaveBeenCalled();
  });
});

let start = 0;
beforeEach(() => { start = Date.now(); });
