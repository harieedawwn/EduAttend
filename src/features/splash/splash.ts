// Cold-start splash = the icon animating itself (reference: docs/preview/icon.html, the user approved this design).
// 1) the blue tick is drawn in one stroke (mask brush, 640 ms, cubic-bezier(.65,0,.2,1)) while the mark settles from 0.9;
// 2) the red drop buds out of the stroke end along its axis: stretch 1.16/0.84 → 0.94/1.06 → 1, 760 ms;
// 3) the red ink spreads down the neck (radial gradient r 40 → 280, SMIL, 620 ms);
// 4) swap to the single smooth outline, hold, fade out 260 ms while the mark grows 6 %. Tap skips. Reduced motion: static.
import art from '../../../assets/icon/eduattend/splash.svg?raw';

const AX = -41.7; // growth axis of the drop (neck base 710,430 → head 856,300)
const ORIGIN = '710px 430px';

export function runSplash(): Promise<void> {
  if (sessionStorage.getItem('splashShown')) return Promise.resolve();
  sessionStorage.setItem('splashShown', '1');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ov = document.createElement('div');
  ov.className = 'splash';
  ov.setAttribute('aria-hidden', 'true');
  ov.innerHTML = art;
  document.body.appendChild(ov);
  const q = <T extends Element>(s: string) => ov.querySelector<T>(s)!;
  const mark = q<SVGGElement>('#mark'), body = q<SVGPathElement>('#body'), drop = q<SVGPathElement>('#drop');
  const full = q<SVGPathElement>('#full'), brush = q<SVGPathElement>('#brush'), grad = q<SVGRadialGradientElement>('#ink');
  const spread = q<SVGAnimateElement>('#spread');
  const anims: Animation[] = [];
  const A = (el: Element, kf: Keyframe[], o: KeyframeAnimationOptions) => anims.push(el.animate(kf, { fill: 'both', ...o }));
  const r = (sx: number, sy: number) => `rotate(${AX}deg) scale(${sx},${sy}) rotate(${-AX}deg)`;
  const finalState = () => { full.style.opacity = '1'; body.style.opacity = '0'; drop.style.opacity = '0'; grad.setAttribute('r', '280'); };

  let end = 500;
  if (reduce) finalState();
  else {
    end = 1550;
    mark.style.transformOrigin = '512px 512px';
    drop.style.transformOrigin = ORIGIN;
    A(mark, [{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 1000, easing: 'cubic-bezier(.16,1,.3,1)' });
    A(brush, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 640, delay: 120, easing: 'cubic-bezier(.65,0,.2,1)' });
    A(drop, [
      { opacity: 0, transform: r(0.05, 0.05), offset: 0 },
      { opacity: 1, transform: r(0.55, 0.38), offset: 0.18 },
      { transform: r(1.16, 0.84), offset: 0.46 },
      { transform: r(0.94, 1.06), offset: 0.68 },
      { transform: r(1.02, 0.985), offset: 0.84 },
      { opacity: 1, transform: r(1, 1), offset: 1 },
    ], { duration: 760, delay: 600, easing: 'cubic-bezier(.33,0,.25,1)' });
    setTimeout(() => { try { spread.beginElement(); } catch { grad.setAttribute('r', '280'); } }, 700);
    setTimeout(() => body.removeAttribute('mask'), 800);
    setTimeout(() => { anims.forEach((a) => a.effect?.target === drop && a.cancel()); finalState(); }, 1400);
  }
  return new Promise((resolve) => {
    let gone = false;
    const out = () => {
      if (gone) return;
      gone = true;
      const svg = q<SVGSVGElement>('svg');
      const a = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
      if (!reduce) svg.animate([{ scale: 1 }, { scale: 1.06 }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' });
      a.onfinish = () => { anims.forEach((x) => x.cancel()); ov.remove(); resolve(); };
    };
    const t = setTimeout(out, end);
    ov.addEventListener('pointerdown', () => { clearTimeout(t); out(); }, { once: true });
  });
}
