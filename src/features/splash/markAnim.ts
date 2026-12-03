// EduAttend mark: one continuous pen stroke (union of disks along a centreline), recomputed every frame,
// so the animated shape is always a single clean silhouette (no masks, no stitched pieces).
// Geometry fitted to the user's design (tools/icon/fit.py, IoU ≈ 0.97). Coordinates: 512-space, drawn ×2 in a 1024 viewBox.
type P = [number, number, number]; // x, y, radius
export const PTS: P[] = [[122.7, 313.0, 34.7], [233.1, 413.0, 36.9], [347.0, 254.4, 56.2], [353.5, 237.3, 51.8], [375.5, 210.7, 31.3], [400.2, 178.3, 24.4], [424.2, 144.9, 41.8]];
const TICK_END = 3; // points 0..3 = the blue tick (C0, vertex, arm, top); 4.. = neck and drop

const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
const lerpP = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Samples the centreline: straight strokes C0→V→B, Catmull-Rom from B on. Each sample carries its arc length. */
function sample(pts: P[], step = 2): { p: P; s: number }[] {
  const out: { p: P; s: number }[] = [];
  let s = 0, prev: P | null = null;
  const push = (p: P) => { if (prev) s += Math.hypot(p[0] - prev[0], p[1] - prev[1]); out.push({ p, s }); prev = p; };
  for (const i of [0, 1]) {
    const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < n; j++) push(lerpP(a, b, j / n));
  }
  const q = pts.slice(1);
  const last = q[q.length - 1], before = q[q.length - 2];
  q.push([2 * last[0] - before[0], 2 * last[1] - before[1], 2 * last[2] - before[2]]);
  for (let i = 1; i < q.length - 2; i++) {
    const n = Math.max(2, Math.round(Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]) / step));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      push([0, 1, 2].map((k) => cr(q[i - 1][k], q[i][k], q[i + 1][k], q[i + 2][k], t)) as P);
    }
  }
  push(pts[pts.length - 1]);
  return out;
}

const disk = ([x, y, r]: P) => (r <= 0.2 ? '' : `M${(x - r) * 2} ${y * 2}a${r * 2} ${r * 2} 0 1 0 ${r * 4} 0a${r * 2} ${r * 2} 0 1 0 ${-r * 4} 0`);

/** Path for a frame. draw: 0..1 of the tick drawn. grow: drop position spring (0..~1.1). head: drop radius spring. */
export function framePath(draw: number, grow: number, head: number): { d: string; hx: number; hy: number } {
  const T = PTS[TICK_END];
  const pts: P[] = PTS.map((p, i) => {
    if (i <= TICK_END) return p;
    const g = Math.max(0, grow);
    const pos = lerpP(T, p, g);
    const isHead = i === PTS.length - 1;
    const thin = 0.62 + 0.38 * Math.min(1, g); // the neck is thinner while it stretches
    const r = isHead ? p[2] * Math.max(0, head) : p[2] * thin * Math.min(1, g * 1.6);
    return [pos[0], pos[1], i === TICK_END + 1 ? lerpP(T, p, Math.min(1, g)).at(2)! * Math.min(1, 0.4 + g) : r];
  });
  const all = sample(pts);
  const tickLen = all.findIndex((a) => Math.hypot(a.p[0] - T[0], a.p[1] - T[1]) < 1.2);
  const tickS = all[tickLen > 0 ? tickLen : all.length - 1].s;
  const cut = tickS * draw;
  let d = '';
  for (const a of all) {
    if (a.s <= tickS) { if (a.s <= cut) d += disk(a.p); }
    else if (grow > 0.001) d += disk(a.p);
  }
  if (draw > 0 && draw < 1) { // round pen tip exactly at the cut
    const k = all.findIndex((a) => a.s > cut);
    if (k > 0) d += disk(lerpP(all[k - 1].p, all[k].p, (cut - all[k - 1].s) / (all[k].s - all[k - 1].s || 1)));
  }
  const h = pts[pts.length - 1];
  return { d, hx: h[0] * 2, hy: h[1] * 2 };
}

// ---- timing ----
const bez = (x1: number, y1: number, x2: number, y2: number) => (x: number) => {
  let t = x;
  for (let i = 0; i < 8; i++) {
    const cx = 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3 - x;
    const dx = 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
    if (Math.abs(dx) < 1e-6) break;
    t = Math.min(1, Math.max(0, t - cx / dx));
  }
  return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
};
const spring = (zeta: number, hz: number) => (t: number) => {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * hz, wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t));
};
const easeDraw = bez(0.8, 0, 0.12, 1), easeOut = bez(0.16, 1, 0.3, 1), easeInk = bez(0.3, 0, 0.1, 1);
const dropSpring = spring(0.55, 2.5), headSpring = spring(0.62, 2.9);
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export const DURATION = 950;
/** Full state at time t (ms). */
export function at(t: number) {
  const draw = easeDraw(clamp((t - 40) / 380));
  const grow = dropSpring((t - 360) / 1000);
  const head = headSpring((t - 390) / 1000);
  // the drop comes out blue, then red ignites from its centre and spreads down the neck
  const ink = easeInk(clamp((t - 470) / 320));
  const scale = 0.92 + 0.08 * easeOut(clamp(t / 520)) - 0.012 * Math.sin(Math.PI * clamp((t - 520) / 260));
  return { ...framePath(draw, grow, head), inkR: 1 + 279 * ink * Math.max(0.6, Math.min(1.05, head)), scale };
}

/** Plays the mark inside an <svg> that has <path id="mark-path"> and <radialGradient id="ink">. Returns a stop fn. */
export function play(svg: SVGSVGElement, speed = 1, onDone?: () => void): () => void {
  const path = svg.querySelector<SVGPathElement>('#mark-path')!;
  const grad = svg.querySelector<SVGRadialGradientElement>('#ink')!;
  const g = svg.querySelector<SVGGElement>('#mark')!;
  const t0 = performance.now();
  let raf = 0;
  const tick = (now: number) => {
    const t = (now - t0) / speed;
    const s = at(t);
    path.setAttribute('d', s.d);
    grad.setAttribute('cx', String(s.hx)); grad.setAttribute('cy', String(s.hy)); grad.setAttribute('r', String(s.inkR));
    g.setAttribute('transform', `translate(512 512) scale(${s.scale}) translate(-512 -512)`);
    if (t < DURATION) raf = requestAnimationFrame(tick); else onDone?.();
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/** Final frame, for reduced motion and the static icon. */
export function finalPath() { return framePath(1, 1, 1).d; }
