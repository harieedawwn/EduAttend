// The finger: the user's pixel-art hand (assets/guide/hand-cursor.svg, unchanged), 24×23 grid drawn at
// 2 px per cell (3 px from 900 px wide) so every pixel stays sharp. Hotspot = fingertip top centre, grid (8.5, 0).
// Moves and presses with the Web Animations API, timings from script.ts (tutorial.md "The pointer").
import { forwardRef, useImperativeHandle, useRef } from 'react';
import hand from '../../../assets/guide/hand-cursor.svg';
import { MOVE, PRESS, RELEASE, RING } from './script';

/** Appears at its first target (never pops in at a corner); hidden on cards without a finger. */
export interface PointerApi {
  moveTo: (el: Element | null) => void;
  press: () => void;
  hide: () => void;
}

const GRID_W = 24, GRID_H = 23, HOT_X = 8.5;
const MOVE_EASE = 'cubic-bezier(.2,.8,.2,1)';
const RELEASE_EASE = 'cubic-bezier(.34,1.56,.64,1)';

const cell = () => (matchMedia('(min-width: 900px)').matches ? 3 : 2);
const anim = (el: Element | null, k: Keyframe[], o: KeyframeAnimationOptions) => {
  if (el && typeof el.animate === 'function') el.animate(k, o);
};

export const Pointer = forwardRef<PointerApi>(function Pointer(_, ref) {
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const at = useRef<{ x: number; y: number } | null>(null);
  const shown = useRef(false);

  const place = (x: number, y: number, from?: { x: number; y: number }) => {
    const c = cell(), el = box.current, im = img.current;
    if (!el || !im) return;
    im.width = GRID_W * c; im.height = GRID_H * c;
    const hx = Math.round(HOT_X * c);
    const to = `translate(${x - hx}px, ${y}px)`;
    el.style.transform = to;
    if (from) anim(el, [{ transform: `translate(${from.x - hx}px, ${from.y}px)` }, { transform: to }], { duration: MOVE, easing: MOVE_EASE });
  };

  useImperativeHandle(ref, () => ({
    moveTo(target) {
      if (!target) return;
      const r = target.getBoundingClientRect();
      const p = { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      const from = at.current;
      at.current = p;
      place(p.x, p.y, shown.current && from ? from : undefined);
      if (!shown.current && box.current) { shown.current = true; box.current.dataset.on = ''; }
    },
    press() {
      const p = at.current;
      anim(img.current, [{ scale: '1', easing: 'ease-out' }, { scale: '.86', offset: PRESS / (PRESS + RELEASE), easing: RELEASE_EASE }, { scale: '1' }], { duration: PRESS + RELEASE });
      if (p && ring.current) {
        ring.current.style.transform = `translate(${p.x - 12}px, ${p.y - 12}px)`;
        anim(ring.current.firstElementChild, [{ scale: '.4', opacity: 0.5 }, { scale: '1.6', opacity: 0 }], { duration: RING, easing: 'ease-out' });
      }
    },
    hide() { shown.current = false; at.current = null; if (box.current) delete box.current.dataset.on; },
  }), []);

  return (
    <>
      <span ref={ring} className="gd-ring" aria-hidden="true"><i /></span>
      <div ref={box} className="gd-ptr" aria-hidden="true">
        <img ref={img} src={hand} alt="" width={GRID_W * 2} height={GRID_H * 2} draggable={false} />
      </div>
    </>
  );
});
