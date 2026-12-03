// Student card: the real card layout with a QR that changes every 1.5 s and its thin ring. No finger.
import { useMemo, useRef } from 'react';
import { renderSVG } from 'uqr';
import { vi } from '../../../constants/vi';
import { Phone, useScript, type DemoCtx } from './kit';

const EVERY = 1500;
export const LENGTH = 3 * EVERY;

export function CardDemo({ ctx }: { ctx: DemoCtx }) {
  const root = useRef<HTMLDivElement>(null);
  const ph = useScript(ctx, root, 0, (go) => ({
    length: LENGTH,
    steps: [0, 1, 2].map((n) => ({ at: n * EVERY, do: () => go(n) })),
  }));
  const svg = useMemo(() => renderSVG(`EA.${vi.guide.className}.${ph}.${'Q'.repeat(24 + ph * 7)}`, { ecc: 'M', border: 4, whiteColor: '#ffffff', blackColor: '#000000' }), [ph]);
  return (
    <Phone screenRef={root}>
      <div className="page card-page gd-card-page">
        <h1 className="card-name">{vi.guide.card.name}</h1>
        <p className="card-cls">{vi.card.className(vi.guide.className)}</p>
        <div className="card-qr">
          <div className="card-svg" dangerouslySetInnerHTML={{ __html: svg }} />
          <svg className="card-ring" viewBox="0 0 100 100" aria-hidden="true">
            <rect x="1" y="1" width="98" height="98" rx="6" pathLength="100" className="ring-bg" />
            {!ctx.still && <rect key={ph} x="1" y="1" width="98" height="98" rx="6" pathLength="100" className="ring-fg" style={{ strokeDasharray: 100, animationDuration: `${EVERY}ms` }} />}
          </svg>
        </div>
        <p className="card-hint">{vi.card.showToScanner}</p>
      </div>
    </Phone>
  );
}
