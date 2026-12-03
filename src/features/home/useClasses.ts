import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { db } from '../../db/schema';

/** Live query hook (no dexie-react-hooks dependency). `undefined` until the first result. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const [v, setV] = useState<T>();
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setV, error: () => setV(undefined) });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return v;
}

export const useClasses = () => useLive(() => db.classes.orderBy('id').toArray());
