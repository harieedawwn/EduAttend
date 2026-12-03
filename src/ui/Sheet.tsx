import { useEffect, useRef, useState, type ReactNode } from 'react';
import { pushSheet } from '../platform/backButton';

interface Props { open: boolean; onClose: () => void; title: string; children: ReactNode }

const DIST = 90, VEL = 0.6;

/** Bottom sheet: drawer curve, scrim, drag handle/header down to close, Esc, focus in / focus back. */
export function Sheet({ open, onClose, title, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef<HTMLElement | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef({ y: 0, t: 0 });

  useEffect(() => {
    if (!open) return;
    prev.current = document.activeElement as HTMLElement | null;
    const id = setTimeout(() => ref.current?.querySelector<HTMLElement>('button, [href], input')?.focus({ preventScroll: true }), 60);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    const popSheet = pushSheet(onClose); // Android back button closes the top sheet
    return () => { popSheet(); clearTimeout(id); removeEventListener('keydown', key); prev.current?.focus?.({ preventScroll: true }); };
  }, [open, onClose]);

  const down = (e: React.PointerEvent) => { start.current = { y: e.clientY, t: performance.now() }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDrag(0); };
  const move = (e: React.PointerEvent) => {
    if (drag === null) return;
    const dy = e.clientY - start.current.y;
    setDrag(dy > 0 ? dy : dy * 0.2); // rubber-band upward
  };
  const up = (e: React.PointerEvent) => {
    if (drag === null) return;
    const dy = e.clientY - start.current.y;
    const v = dy / Math.max(1, performance.now() - start.current.t);
    setDrag(null);
    if (dy > DIST || v > VEL) onClose();
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
  };

  return (
    <>
      <div className={`scrim${open ? ' open' : ''}`} onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        className={`sheet${open ? ' open' : ''}${drag !== null ? ' drag' : ''}`}
        style={drag !== null ? { translate: `0 ${drag}px` } : undefined}
        role="dialog" aria-modal="true" aria-label={title} aria-hidden={!open}
        inert={!open}
      >
        <div className="sheet-grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="handle" />
          <h2 className="sheet-title">{title}</h2>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}
