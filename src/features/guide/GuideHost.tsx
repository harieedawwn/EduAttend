// Mounted once in App: opens the guide the first time a class is opened with a role, and renders it (lazy).
import { lazy, Suspense, useEffect } from 'react';
import { useRoute } from 'wouter';
import { db } from '../../db/schema';
import { useRecovery } from '../../sync/share';
import { maybeFirstGuide, useGuide } from './store';

const Guide = lazy(() => import('./Guide'));

export function GuideHost() {
  const [, p] = useRoute('/c/:id');
  const id = p?.id;
  const open = useGuide((s) => s.open);
  const recovery = useRecovery((s) => !!s.code); // the recovery code comes first; the guide waits until it is closed
  useEffect(() => {
    if (!id || recovery) return;
    let off = false;
    void db.classes.get(id).then((c) => { if (c && !off) void maybeFirstGuide(c.myRole); });
    return () => { off = true; };
  }, [id, recovery]);
  if (!open || recovery) return null;
  return <Suspense fallback={null}><Guide role={open.role} from={open.from} /></Suspense>;
}
