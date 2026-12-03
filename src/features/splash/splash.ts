// Cold-start splash: the icon mark builds itself (≤ 1.2 s, tap to skip), then fades while the app is already
// rendered underneath. Framework-free so it can run before React mounts. Reference: docs/preview/index.html.
// Android: the system splash shows only the brand background (blank icon), so this takes over without a flash.
import icon from '../../../assets/icon/phan/icon.svg?raw';

const EASE = 'cubic-bezier(.23,1,.32,1)';
const SPRING = 'cubic-bezier(.34,1.36,.64,1)';

export function runSplash(): Promise<void> {
  if (sessionStorage.getItem('splashShown')) return Promise.resolve();
  sessionStorage.setItem('splashShown', '1');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ov = document.createElement('div');
  ov.className = 'splash';
  ov.setAttribute('aria-hidden', 'true');
  // the overlay paints the background with CSS (see splash.css); hide the SVG's own background shapes
  ov.innerHTML = icon.replace(/id="(g|lamp|chalk|sh|hd|ck)"/g, 'id="s$1"').replace(/url\(#(g|lamp|chalk|sh|hd|ck)\)/g, 'url(#s$1)');
  document.body.appendChild(ov);
  const svg = ov.querySelector('svg')!;
  const anims: Animation[] = [];
  const A = (el: Element, kf: Keyframe[], o: KeyframeAnimationOptions) => anims.push(el.animate(kf, { fill: 'both', easing: EASE, ...o }));

  let end = 450;
  if (!reduce) {
    end = 1150;
    A(svg, [{ scale: 0.94 }, { scale: 1 }], { duration: 900 });
    // the tick is a filled chalk shape: reveal it left→right like a stroke being drawn
    A(svg.querySelector('#tick')!, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 560, delay: 140 });
    A(svg.querySelector('#head')!, [{ transform: 'translateY(90px) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, delay: 430, easing: SPRING });
  }

  return new Promise((resolve) => {
    let gone = false;
    const out = () => {
      if (gone) return;
      gone = true;
      const a = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
      if (!reduce) svg.animate([{ scale: 1 }, { scale: 1.06 }], { duration: 260, easing: EASE, fill: 'forwards' });
      a.onfinish = () => { anims.forEach((x) => x.cancel()); ov.remove(); resolve(); };
    };
    const t = setTimeout(out, end);
    ov.addEventListener('pointerdown', () => { clearTimeout(t); out(); }, { once: true });
  });
}
