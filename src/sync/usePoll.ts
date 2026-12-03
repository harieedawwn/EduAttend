import { useEffect } from 'react';
import { syncClass } from './engine';

/** 10 s refresh, only while the group-review or scan screen is open and visible. */
export function useSyncPoll(classId: string, on: boolean, everyMs = 10_000) {
  useEffect(() => {
    if (!on) return;
    const tick = () => { if (document.visibilityState === 'visible') void syncClass(classId, true); };
    tick();
    const id = setInterval(tick, everyMs);
    return () => clearInterval(id);
  }, [classId, on, everyMs]);
}
