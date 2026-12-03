// Switching palette or theme: the new look grows as a circle from where the user tapped (View Transitions API).
// Browsers without it, and reduced motion, switch instantly.
let lastX = -1;
let lastY = -1;
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => { lastX = e.clientX; lastY = e.clientY; }, { capture: true, passive: true });
}

type VTDoc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };

export function withReveal(change: () => void): void {
  const d = document as VTDoc;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!d.startViewTransition || reduce) { change(); return; }
  const x = lastX >= 0 ? lastX : innerWidth / 2;
  const y = lastY >= 0 ? lastY : innerHeight / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const t = d.startViewTransition(change);
  const ms = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--d-reveal')) || 0;
  void t.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: ms, easing: getComputedStyle(document.documentElement).getPropertyValue('--ease-move').trim() || 'ease', pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => {});
}
