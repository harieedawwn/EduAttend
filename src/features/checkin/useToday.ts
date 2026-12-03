// The session screen's "today" (bugs-1.0 #15): re-read on focus / visibility and every minute, so a screen left open
// overnight moves to the new day instead of marking yesterday.
import { useEffect, useRef, useState } from 'react';
import { localDate } from '../../db/ids';

export function useToday(onNewDay?: (from: string, to: string) => void): string {
  const [date, setDate] = useState(localDate);
  const cur = useRef(date);
  const cb = useRef(onNewDay);
  cb.current = onNewDay;
  useEffect(() => {
    const check = () => {
      const now = localDate();
      if (now === cur.current) return;
      const from = cur.current;
      cur.current = now;
      setDate(now);
      cb.current?.(from, now);
    };
    const id = setInterval(check, 60_000);
    const vis = () => { if (!document.hidden) check(); };
    document.addEventListener('visibilitychange', vis);
    addEventListener('focus', check);
    check();
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); removeEventListener('focus', check); };
  }, []);
  return date;
}
