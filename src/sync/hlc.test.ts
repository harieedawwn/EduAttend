import { Hlc, parse } from './hlc';

describe('hlc', () => {
  it('orders increasing stamps lexicographically', () => {
    let t = 1_000;
    const h = new Hlc('AAAAAAAAAA', undefined, () => t);
    const a = h.tick(); t += 5; const b = h.tick();
    expect(a < b).toBe(true);
  });
  it('same millisecond bumps the counter', () => {
    const h = new Hlc('AAAAAAAAAA', undefined, () => 1_000);
    const a = h.tick(), b = h.tick(), c = h.tick();
    expect(a < b && b < c).toBe(true);
    expect(parse(c).counter).toBe(2);
  });
  it('clock going backwards never goes backwards', () => {
    let t = 5_000;
    const h = new Hlc('AAAAAAAAAA', undefined, () => t);
    const a = h.tick(); t = 1_000; const b = h.tick();
    expect(a < b).toBe(true);
  });
  it('receive from the future moves our next stamp past it', () => {
    const h = new Hlc('BBBBBBBBBB', undefined, () => 1_000);
    const remote = new Hlc('AAAAAAAAAA', undefined, () => 9_000_000).tick();
    h.receive(remote);
    expect(h.tick() > remote).toBe(true);
  });
  it('tie on ms and counter is broken by device id', () => {
    const a = new Hlc('AAAAAAAAAA', undefined, () => 1_000).tick();
    const b = new Hlc('BBBBBBBBBB', undefined, () => 1_000).tick();
    expect(a < b).toBe(true);
  });
});
