// Hybrid logical clock (data.md §1). String form compares lexicographically:
// `${ms base36 x9}.${counter base36 x3}.${deviceId}`. State is persisted by the caller (meta table).
export interface HlcState { ms: number; counter: number }

const fmt = (ms: number, counter: number, device: string) =>
  `${ms.toString(36).padStart(9, '0')}.${counter.toString(36).padStart(3, '0')}.${device}`;

export function parse(h: string): { ms: number; counter: number; device: string } {
  const [a, b, ...rest] = h.split('.');
  return { ms: parseInt(a, 36), counter: parseInt(b, 36), device: rest.join('.') };
}

export class Hlc {
  constructor(public device: string, public state: HlcState = { ms: 0, counter: 0 }, private now: () => number = Date.now) {}

  /** Local write */
  tick(): string {
    const t = this.now();
    if (t > this.state.ms) this.state = { ms: t, counter: 0 };
    else this.state = { ms: this.state.ms, counter: this.state.counter + 1 };
    return fmt(this.state.ms, this.state.counter, this.device);
  }

  /** Pulling a remote stamp: move our clock past it so a fast-clock phone cannot win forever */
  receive(remote: string): void {
    const r = parse(remote);
    const t = this.now();
    const ms = Math.max(t, this.state.ms, r.ms);
    let counter = 0;
    if (ms === this.state.ms && ms === r.ms) counter = Math.max(this.state.counter, r.counter) + 1;
    else if (ms === this.state.ms) counter = this.state.counter + 1;
    else if (ms === r.ms) counter = r.counter + 1;
    this.state = { ms, counter };
  }
}
