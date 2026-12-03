import { useEffect, useRef, useState } from 'react';

/** `42/45` with `/45` smaller; a change animates translateY 6 px + fade 220 ms. */
export function Count({ value, total }: { value: number; total: number }) {
  const [anim, setAnim] = useState(0);
  const prev = useRef(value);
  useEffect(() => { if (prev.current !== value) { prev.current = value; setAnim((a) => a + 1); } }, [value]);
  return (
    <span className="count num" aria-label={`${value}/${total}`}>
      <span key={anim} className={anim ? 'count-n count-n-anim' : 'count-n'}>{value}</span>
      <small>/{total}</small>
    </span>
  );
}
