// Live camera + detection loop (qr.md §4). Default export so SessionPage can lazy-load it: none of this
// (nor the detector, nor the wasm) is in the initial bundle.
import { useEffect, useRef, useState } from 'react';
import { vi } from '../../constants/vi';
import { sound } from '../../sound/sound';
import { haptic } from '../../platform/haptics';
import type { Mark, Student } from '../../types/attendance';
import { createDetector } from './detector';
import { judge } from './scanLogic';
import type { Fail } from '../../lib/qr-crypto';
import './scan.css';

export interface CameraProps {
  classId: string;
  students: Map<string, Student>;
  marks: Map<string, Mark>;
  onOk: (s: Student, source: 'scan' | 'card') => void;
}

const FRAME_MS = 125; // ~8 detections per second
const SHOW_MS = 1200;
const errText = (r: Fail) => (r === 'expired' ? vi.scan.expired : r === 'card' ? vi.scan.cardOld : r === 'badsig' || r === 'format' ? vi.scan.badCode : vi.scan.unknown);

type Flash = { n: number; text: string; kind: 'ok' | 'soft' | 'err' };
type Phase = 'loading' | 'ready' | 'denied' | 'failed';
const OPEN_TIMEOUT_MS = 8000; // camera + detector must be up by then, else "Thử lại" (bugs-1.0 #7)

export default function Camera({ classId, students, marks, onOk }: CameraProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [flash, setFlash] = useState<Flash>();
  const [attempt, setAttempt] = useState(0);
  const live = useRef({ classId, students, marks, onOk });
  live.current = { classId, students, marks, onOk };

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let hide: ReturnType<typeof setTimeout> | undefined;
    let ready = false;
    let n = 0;
    setPhase('loading');
    const giveUp = setTimeout(() => { if (!ready && !stopped) { stopped = true; stream?.getTracks().forEach((x) => x.stop()); setPhase('failed'); } }, OPEN_TIMEOUT_MS);
    const recent = new Map<string, number>();
    const justMarked = new Map<string, number>();
    const show = (text: string, kind: Flash['kind']) => {
      setFlash({ n: ++n, text, kind });
      clearTimeout(hide);
      hide = setTimeout(() => setFlash(undefined), SHOW_MS);
    };

    const handle = async (raw: string) => {
      const c = live.current;
      const now = Date.now();
      const o = await judge(raw, { classId: c.classId, students: c.students, marks: c.marks, recent, now });
      if (stopped || o.kind === 'ignored') return;
      if (o.kind === 'ok') {
        if (now - (justMarked.get(o.student.id) ?? 0) < 3000) { show(vi.scan.again(o.student.name), 'soft'); return; } // card + phone of the same student
        justMarked.set(o.student.id, now);
        sound.play('scanOk'); haptic('light');
        show(vi.scan.ok(o.student.name), 'ok');
        c.onOk(o.student, o.source);
      } else if (o.kind === 'again') {
        show(vi.scan.again(o.student.name), 'soft'); // soft: no error sound
      } else {
        sound.play('scanErr'); haptic('warning');
        show(errText(o.reason), 'err');
      }
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const det = await createDetector();
        if (stopped) return;
        ready = true;
        clearTimeout(giveUp);
        setPhase('ready');
        let busy = false;
        let last = 0;
        const next = () => {
          if (stopped) return;
          const rvfc = (v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback;
          if (rvfc) rvfc.call(v, tick); else timer = setTimeout(tick, FRAME_MS);
        };
        const tick = async () => {
          const t = performance.now();
          if (!document.hidden && !busy && t - last >= FRAME_MS && v.readyState >= 2) {
            busy = true; last = t;
            try { for (const raw of await det.detect(v)) await handle(raw); } catch { /* a bad frame: next one */ }
            busy = false;
          }
          next();
        };
        next();
      } catch (e) {
        clearTimeout(giveUp);
        if (!stopped) setPhase((e as { name?: string })?.name === 'NotAllowedError' ? 'denied' : 'failed');
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer); clearTimeout(hide); clearTimeout(giveUp);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [attempt]);

  if (phase === 'denied' || phase === 'failed') {
    return (
      <div className="scan-denied" role="alert">
        <p>{phase === 'denied' ? vi.scan.noCamera : vi.scan.cameraFailed}</p>
        <button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>{vi.common.retry}</button>
      </div>
    );
  }
  return (
    <section className="scan-cam" aria-label={vi.scan.viewfinder}>
      <video ref={video} className="scan-video" playsInline muted />
      <i className="scan-frame" aria-hidden="true" />
      {phase === 'loading' && <p className="scan-wait" role="status">{vi.scan.loading}</p>}
      {flash && <p key={flash.n} className="scan-flash" data-k={flash.kind} role="status">{flash.text}</p>}
    </section>
  );
}
