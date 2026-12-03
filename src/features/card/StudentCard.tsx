// Student card (product.md §5.9): rotating QR every 15 s with a thin ring, name, class, today's line, screen kept awake.
import { useEffect, useMemo, useRef, useState } from 'react';
import { renderSVG } from 'uqr';
import { vi } from '../../constants/vi';
import { db } from '../../db/schema';
import { localDate } from '../../db/ids';
import { useLive } from '../home/useClasses';
import { msToNextWindow, phonePayload, WINDOW_S } from '../../lib/qr-crypto';
import { fetchMe, loadIdentity, type MeInfo, type StudentIdentity } from './identity';
import { NativeWake } from './wake';
import './card.css';

export function StudentCard({ classId }: { classId: string }) {
  const [ident, setIdent] = useState<StudentIdentity | null>();
  useEffect(() => { void loadIdentity(classId).then((i) => setIdent(i ?? null)); }, [classId]);
  const [, setTick] = useState(0);
  // 1 s ticker while visible: the countdown and the ring follow the clock (bugs-1.0 #8)
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined;
    const start = () => { clearInterval(id); if (!document.hidden) id = setInterval(() => setTick((n) => n + 1), 1000); };
    start();
    document.addEventListener('visibilitychange', start);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', start); };
  }, []);
  const cls = useLive(async () => (await db.classes.get(classId)) ?? null, [classId]);
  const stu = useLive(async () => (ident ? (await db.students.get(ident.studentId)) ?? null : null), [ident]);
  const [payload, setPayload] = useState<{ raw: string; at: number }>();
  const [me, setMe] = useState<MeInfo>();
  const alive = useRef(true);

  useEffect(() => () => { alive.current = false; }, []);
  useEffect(() => { void fetchMe(classId).then((m) => { if (alive.current) setMe(m); }); }, [classId]);
  useEffect(() => NativeWake.keepAwake(), []);

  // sign at the start of every 15 s window; re-sign when the screen comes back (timers sleep in the background)
  useEffect(() => {
    if (!ident) return;
    let timer: ReturnType<typeof setTimeout>;
    let off = false;
    const make = async () => {
      clearTimeout(timer);
      const now = Date.now();
      const raw = await phonePayload(ident.pair.privateKey, ident.classId, ident.studentId, now);
      if (off) return;
      setPayload({ raw, at: now });
      timer = setTimeout(() => void make(), msToNextWindow(now) + 20);
    };
    void make();
    const vis = () => { if (!document.hidden) void make(); };
    document.addEventListener('visibilitychange', vis);
    return () => { off = true; clearTimeout(timer); document.removeEventListener('visibilitychange', vis); };
  }, [ident]);

  const svg = useMemo(() => (payload ? renderSVG(payload.raw, { ecc: 'M', border: 4, whiteColor: '#ffffff', blackColor: '#000000' }) : ''), [payload]);
  const name = stu?.name ?? me?.name ?? '';
  const today = useMemo(() => {
    if (!me) return '';
    const day = me.marks.filter((m) => m.date === localDate());
    const here = day.find((m) => m.status !== 'abs_ex' && m.status !== 'abs_unex');
    if (here) return vi.card.today(here.time ?? '');
    return day.length ? vi.card.todayAbsent : '';
  }, [me]);

  if (ident === null) return <main className="page"><p className="err" role="alert">{vi.card.lostKey}</p></main>;
  const left = payload ? Math.max(0, Math.ceil(msToNextWindow(payload.at) / 1000)) : WINDOW_S;
  const elapsed = payload ? (WINDOW_S * 1000 - msToNextWindow(payload.at)) / 1000 : 0;
  return (
    <main className="page card-page">
      <h1 className="card-name">{name || vi.common.loading}</h1>
      <p className="card-cls">{vi.card.className(cls?.name ?? me?.className ?? '')}</p>
      <div className="card-qr" role="img" aria-label={vi.card.qrLabel(name)}>
        <div className="card-svg" dangerouslySetInnerHTML={{ __html: svg }} />
        <svg className="card-ring" viewBox="0 0 100 100" aria-hidden="true">
          <rect x="1" y="1" width="98" height="98" rx="6" pathLength="100" className="ring-bg" />
          {payload && <rect key={payload.raw} x="1" y="1" width="98" height="98" rx="6" pathLength="100" className="ring-fg" style={{ strokeDasharray: 100, animationDuration: `${WINDOW_S}s`, animationDelay: `-${elapsed}s` }} />}
        </svg>
      </div>
      <p className="card-left num" aria-hidden="true">{vi.card.secondsLeft(left)}</p>
      <p className="card-hint">{vi.card.showToScanner}</p>
      {today && <p className="card-today num">{today}</p>}
      {me && (
        <section aria-label={vi.card.recent}>
          <h2 className="h2">{vi.card.recent}</h2>
          <div className="list">
            {me.marks.filter((m) => m.status !== 'present' || m.time).slice(-10).reverse().map((m) => (
              <div key={m.sessionId} className="row"><span className="row-t num">{m.date.split('-').reverse().slice(0, 2).join('/')} · {vi.mark.status[m.status as keyof typeof vi.mark.status] ?? m.status}{m.time ? ` ${m.time}` : ''}</span></div>
            ))}
            {!me.marks.length && <div className="row"><span className="row-t card-hint">{vi.card.noRecent}</span></div>}
          </div>
        </section>
      )}
    </main>
  );
}
