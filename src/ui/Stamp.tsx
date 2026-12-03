import { useEffect, useState } from 'react';

/** Rubber-stamp badge (e.g. "Đã chốt 07:20"): lands scale 1.25 → 1, rotated −5°, with a small spring. */
export function Stamp({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id); }, [text]);
  return <span className={`stamp num${on ? ' show' : ''}`}>{text}</span>;
}
