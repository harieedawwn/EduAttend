// Cold-start splash: the approved icon animation (docs/preview/icon.html). The mark is one silhouette rebuilt every
// frame by markAnim.ts (tick drawn as a pen stroke, red drop buds out on a spring, ink spreads), so nothing can tear.
// ≈ 1.5 s, tap to skip, cold start only; reduced motion → final frame, short fade.
import { play, finalPath, DURATION } from './markAnim';

const SVG = `<svg viewBox="0 0 1024 1024"><defs><radialGradient id="ink" gradientUnits="userSpaceOnUse" cx="848" cy="290" r="280">
<stop offset=".3" stop-color="#EC4F39"/><stop offset=".55" stop-color="#8B56A6"/><stop offset=".86" stop-color="#2253D1"/><stop offset="1" stop-color="#2152CF"/>
</radialGradient></defs><g id="mark"><path id="mark-path" fill="url(#ink)"/></g></svg>`;

export function runSplash(): Promise<void> {
  if (sessionStorage.getItem('splashShown')) return Promise.resolve();
  sessionStorage.setItem('splashShown', '1');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ov = document.createElement('div');
  ov.className = 'splash';
  ov.setAttribute('aria-hidden', 'true');
  ov.innerHTML = SVG;
  document.body.appendChild(ov);
  const svg = ov.querySelector('svg')!;
  let stop = () => {};
  if (reduce) svg.querySelector('#mark-path')!.setAttribute('d', finalPath());
  else stop = play(svg);

  return new Promise((resolve) => {
    let gone = false;
    const out = () => {
      if (gone) return;
      gone = true;
      const a = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
      if (!reduce) svg.animate([{ scale: 1 }, { scale: 1.06 }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' });
      a.onfinish = () => { stop(); ov.remove(); resolve(); };
    };
    const t = setTimeout(out, reduce ? 450 : DURATION + 150);
    ov.addEventListener('pointerdown', () => { clearTimeout(t); out(); }, { once: true });
  });
}
