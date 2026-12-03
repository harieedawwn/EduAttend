// Shared pieces for the guide demos: the fake class, the scaled phone frame, the mini session screen and the
// hook that drives a demo's phase from its script (tutorial.md "The demos are real UI, not videos").
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Count, Stamp, StatusPill } from '../../../ui';
import { vi } from '../../../constants/vi';
import { shortNames } from '../../../lib/text';
import type { ClassSettings, Mark, MarkStatus, Student } from '../../../types/attendance';
import { createRunner, tap, type Step } from '../script';
import type { PointerApi } from '../pointer';

export const W = 390; // design width of the phone screen
export const H = 720;

export interface DemoCtx {
  /** this card is on screen and the tab is visible */
  active: boolean;
  /** reduced motion or error fallback: no finger, no loop, final state */
  still: boolean;
  ptr: PointerApi;
  /** Esc / Android back inside a demo sheet = Bỏ qua */
  exit: () => void;
}

// ---- fake class ----
export const SETTINGS: ClassSettings = { mode: 'tap', view: 'map', groups: 3, level: 'thcs_thpt', mainSlot: 'S', seatsPerDesk: 2, desksPerColumn: 4, schoolYearStart: '09-01' };
export const STUDENTS: Student[] = vi.guide.names.map((name, i) => {
  const col = Math.floor(i / 8), row = Math.floor((i % 8) / 2), pos = i % 2;
  return { id: `s${i}`, classId: 'guide', name, group: col + 1, order: i, seat: { col, row, pos }, archived: false, hlc: '' };
});
export const SHORT = new Map(shortNames(STUDENTS.map((s) => s.name)).map((n, i) => [STUDENTS[i]!.id, n]));
export const NO_FLAGS = new Map();
export const DATE = '2026-12-03';

export function mark(studentId: string, status: MarkStatus, time?: string): Mark {
  return { sessionId: 'guide', studentId, classId: 'guide', date: DATE, status, time, by: 'guide', source: 'tap', hlc: '' };
}
export const marksOf = (...ms: Mark[]) => new Map(ms.map((m) => [m.studentId, m]));
export const presentCount = (marks: Map<string, Mark>) => STUDENTS.length - [...marks.values()].filter((m) => m.status.startsWith('abs')).length;

// ---- phase driven by the script ----
export interface Script { length: number; steps: Step[] }

/** Phase 0 → … as the script runs; `final` (the most telling frame) when still. `build` gets the phase setter and a frame query. */
export function useScript(ctx: DemoCtx, root: RefObject<HTMLElement | null>, final: number, build: (go: (n: number) => void, q: Q) => Script) {
  const [phase, setPhase] = useState(ctx.still ? final : 0);
  const buildRef = useRef(build);
  buildRef.current = build;
  const { active, still } = ctx;
  useEffect(() => {
    if (still) { setPhase(final); return; }
    if (!active) { setPhase(0); return; }
    const q: Q = (sel) => root.current?.querySelector(sel) ?? null;
    const s = buildRef.current(setPhase, q);
    const r = createRunner(s.steps, { length: s.length, reset: () => setPhase(0) });
    const vis = () => (document.hidden ? r.pause() : r.play());
    vis();
    document.addEventListener('visibilitychange', vis);
    return () => { r.pause(); document.removeEventListener('visibilitychange', vis); };
  }, [active, still, final, root]);
  return phase;
}

export type Q = (sel: string) => Element | null;

/** One finger tap on whatever `sel` finds at that moment. */
export const tapOn = (ptr: PointerApi, q: Q, at: number, sel: string, act: () => void) =>
  tap(at, () => ptr.moveTo(q(sel)), () => ptr.press(), act);

// ---- the phone frame: a 390 px screen scaled to fit the stage ----
export function Phone({ children, screenRef, small }: { children: ReactNode; screenRef?: RefObject<HTMLDivElement | null>; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = box.current?.parentElement;
    if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / W, el.clientHeight / H) * (small ? 0.5 : 1));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [small]);
  return (
    <div ref={box} className={`gd-phone${small ? ' gd-phone-s' : ''}`} style={{ width: W * scale, height: H * scale }}>
      <div ref={screenRef} className="gd-screen" style={{ width: W, height: H, transform: `scale(${scale})` }}>{children}</div>
    </div>
  );
}

// ---- mini session screen: real header classes, Count, Stamp, StatusPill ----
export function Screen({ present, total = STUDENTS.length, closedAt, pill, foot, children }: { present: number; total?: number; closedAt?: string; pill?: boolean; foot?: ReactNode; children: ReactNode }) {
  return (
    <div className="gd-ck">
      <header className="ck-head">
        <div className="ck-nav"><StatusPill text={pill ? vi.sync.waiting : undefined} /></div>
        <div className="ck-title">
          <div className="ck-cls">
            <h1>{vi.guide.className}</h1>
            <div className="ck-sub"><span className="ck-when num">{vi.guide.when}</span>{closedAt && <Stamp text={vi.session.closed(closedAt)} />}</div>
          </div>
          <div className="ck-count"><Count value={present} total={total} /><span className="ck-count-l">{vi.session.present}</span></div>
        </div>
      </header>
      <div className="ck-body">{children}</div>
      {foot && <footer className="ck-foot">{foot}</footer>}
    </div>
  );
}
