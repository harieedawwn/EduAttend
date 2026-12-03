// "Hướng dẫn nhanh" (docs/spec/tutorial.md): full-screen cards with live demos of the real UI, a scripted finger,
// Bỏ qua / Tiếp tục / dots / swipe. Only the visible card runs; reduced motion shows each card's final state.
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { vi } from '../../constants/vi';
import { Button } from '../../ui';
import { sound } from '../../sound/sound';
import { usePrefs } from '../../app/prefs';
import { pushSheet } from '../../platform/backButton';
import type { Role } from '../../types/attendance';
import { cardsFor, type GuideCard } from './cards';
import { Pointer, type PointerApi } from './pointer';
import { closeGuide, type GuideFrom } from './store';
import type { DemoCtx } from './demos/kit';
import '../checkin/checkin.css';
import './guide.css';

const G = vi.guide;
const reducedMq = () => matchMedia('(prefers-reduced-motion: reduce)');

/** A demo that throws falls back to its still final state, and to nothing if that throws too. */
class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  render() { return this.state.err ? this.props.fallback : this.props.children; }
}

function Demo({ card, ctx }: { card: GuideCard; ctx: DemoCtx }) {
  const D = card.Demo;
  return (
    <Boundary fallback={<Boundary fallback={null}><D ctx={{ ...ctx, active: false, still: true }} /></Boundary>}>
      <D ctx={ctx} />
    </Boundary>
  );
}

export default function Guide({ role, from }: { role: Role; from: GuideFrom }) {
  const cards = useMemo(() => cardsFor(role), [role]);
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(!document.hidden);
  const [reduced, setReduced] = useState(() => reducedMq().matches);
  const track = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const goRef = useRef<(d: number) => void>(() => {});
  const ptrRef = useRef<PointerApi>(null);
  const ptr = useMemo<PointerApi>(() => ({
    moveTo: (el) => ptrRef.current?.moveTo(el),
    press: () => ptrRef.current?.press(),
    hide: () => ptrRef.current?.hide(),
  }), []);

  const exit = useCallback(() => closeGuide(), []);

  useEffect(() => {
    foot.current?.querySelector<HTMLElement>('.btn-primary')?.focus({ preventScroll: true });
    sound.setMuted(true); // demos are silent
    const popBack = pushSheet(exit); // Android back = Bỏ qua
    const mq = reducedMq();
    const onMq = () => setReduced(mq.matches);
    const onVis = () => setVisible(!document.hidden);
    const onKey = (e: KeyboardEvent) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (e.key === 'Escape') { e.preventDefault(); exit(); } else if (d) { e.preventDefault(); goRef.current(d); }
    };
    addEventListener('keydown', onKey);
    mq.addEventListener('change', onMq);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      popBack();
      removeEventListener('keydown', onKey);
      sound.setMuted(!usePrefs.getState().sound);
      mq.removeEventListener('change', onMq);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [exit]);

  // the card that is mostly on screen is the one that runs (slop-ok: picks the running demo, no reveal animation)
  useEffect(() => {
    const root = track.current;
    if (!root) return;
    const io = new IntersectionObserver((es) => { // slop-ok: picks the running demo, not a reveal
      for (const e of es) if (e.isIntersecting) setIdx(Number((e.target as HTMLElement).dataset.i));
    }, { root, threshold: 0.6 });
    for (const el of root.children) io.observe(el);
    return () => io.disconnect();
  }, [cards]);

  useEffect(() => { if (reduced || !cards[idx]?.finger) ptr.hide(); }, [idx, reduced, cards, ptr]);

  const go = (i: number) => {
    if (i < 0) return;
    if (i >= cards.length) { exit(); return; }
    track.current?.children[i]?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', inline: 'start', block: 'nearest' });
  };
  goRef.current = (d) => go(idx + d);
  const last = idx === cards.length - 1;

  return (
    <div className="gd" role="dialog" aria-modal="true" aria-label={G.title}>
      <div className="gd-top">
        <Button variant="ghost" onClick={exit}>{G.skip}</Button>
      </div>
      <div ref={track} className="gd-track">
        {cards.map((c, i) => (
          <section key={c.key} className="gd-card" data-i={i} aria-hidden={i !== idx} inert={i !== idx}>
            <div className="gd-stage" inert aria-hidden="true">
              <Demo card={c} ctx={{ active: i === idx && visible && !reduced, still: reduced, ptr, exit }} />
            </div>
            <div className="gd-txt">
              <h2>{c.title}</h2>
              <p>{c.text}</p>
            </div>
          </section>
        ))}
      </div>
      <div ref={foot} className="gd-foot">
        {cards.length > 1 && (
          <div className="gd-dots">
            {cards.map((c, i) => <button key={c.key} type="button" className="gd-dot" aria-label={G.dot(i + 1, cards.length)} aria-current={i === idx ? 'step' : undefined} onClick={() => go(i)} />)}
          </div>
        )}
        <Button variant="primary" size="footer" block onClick={() => go(idx + 1)}>
          {last ? (from === 'settings' ? G.done : G.start) : G.next}
        </Button>
      </div>
      {!reduced && <Pointer ref={ptrRef} />}
    </div>
  );
}
