// Deterministic demo runner (tutorial.md "The demos are real UI"): steps at fixed offsets from the start of each cycle,
// a pause after the cycle, then `reset` and again. Times are measured from the cycle start, never chained, so a
// loop never drifts. Pure: the clock and timers are injectable (tests use fake timers).

export interface Step { at: number; do: () => void }

export interface Clock {
  now: () => number;
  set: (fn: () => void, ms: number) => unknown;
  clear: (id: unknown) => void;
}

const realClock: Clock = {
  now: () => Date.now(),
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
};

export interface RunnerOptions {
  /** cycle length in ms (3.5–5 s in the spec); must be ≥ the last step */
  length: number;
  /** pause between cycles; default 600 ms */
  gap?: number;
  /** puts the demo back to its first frame; runs before every cycle */
  reset: () => void;
  clock?: Clock;
}

export interface Runner {
  play: () => void;
  pause: () => void;
  /** back to the start of a cycle (stays paused if paused) */
  reset: () => void;
  readonly running: boolean;
  /** completed cycles since creation */
  readonly cycles: number;
}

export const GAP = 600;

export function createRunner(steps: Step[], o: RunnerOptions): Runner {
  const clock = o.clock ?? realClock;
  const list = [...steps].sort((a, b) => a.at - b.at);
  const end = Math.max(o.length, list.at(-1)?.at ?? 0) + (o.gap ?? GAP);
  let next = 0; // index of the next step to run
  let elapsed = 0; // ms into the cycle when paused
  let start = 0; // clock time of the cycle start while running
  let timer: unknown;
  let running = false;
  let cycles = 0;

  const begin = () => { next = 0; elapsed = 0; o.reset(); };

  const tick = () => {
    timer = undefined;
    for (;;) {
      const t = clock.now() - start;
      while (next < list.length && list[next]!.at <= t) list[next++]!.do();
      if (next < list.length || t < end) break;
      cycles++;
      start += end; // anchored to the previous start: no drift
      begin(); // and run the new cycle's first steps in this same tick
    }
    schedule();
  };

  const schedule = () => {
    if (!running) return;
    const due = next < list.length ? list[next]!.at : end;
    timer = clock.set(tick, Math.max(0, start + due - clock.now()));
  };

  const stop = () => { if (timer !== undefined) clock.clear(timer); timer = undefined; };

  begin();
  return {
    play() {
      if (running) return;
      running = true;
      start = clock.now() - elapsed;
      schedule();
    },
    pause() {
      if (!running) return;
      elapsed = clock.now() - start;
      running = false;
      stop();
    },
    reset() {
      stop();
      begin();
      if (running) { start = clock.now(); schedule(); }
    },
    get running() { return running; },
    get cycles() { return cycles; },
  };
}

// ---- finger timing (tutorial.md "The pointer") ----
export const MOVE = 300; // glide to the target
export const SETTLE = 75; // short rest before the press
export const PRESS = 70;
export const RELEASE = 120;
export const RING = 320;
/** ms from the start of a tap to the press frame (the UI reacts here) */
export const TAP_AT = MOVE + SETTLE;

/** move the finger to `target`, then press it; `act` runs on the press frame. */
export function tap(at: number, move: () => void, press: () => void, act: () => void): Step[] {
  return [{ at, do: move }, { at: at + TAP_AT, do: () => { press(); act(); } }];
}
