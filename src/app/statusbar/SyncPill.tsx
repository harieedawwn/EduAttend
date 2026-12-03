// Top-bar sync pill (product.md §8): nothing when synced; "Đang gửi…" while a request runs;
// "Chờ có mạng" when changes are waiting and the network (or server) is not answering; lost access is permanent.
// Refused changes (bugs-1.0 #4) show "N thay đổi không gửi được"; tapping it opens the list.
import { useState } from 'react';
import { vi } from '../../constants/vi';
import { useLive } from '../../features/home/useClasses';
import { db } from '../../db/schema';
import { useSyncUi } from '../../sync/engine';
import { StatusPill } from '../../ui';
import { FailedOpsSheet } from './FailedOpsSheet';
import '../../features/people/people.css';

export function SyncPill({ classId }: { classId: string }) {
  const [open, setOpen] = useState(false);
  const info = useLive(async () => {
    const c = await db.classes.get(classId);
    return { shared: !!c?.token, lost: !!c?.lostAccess, pending: await db.outbox.where('classId').equals(classId).count(), failed: await db.failedOps.where('classId').equals(classId).count() };
  }, [classId]);
  const sending = useSyncUi((s) => s.sending.includes(classId));
  const failing = useSyncUi((s) => s.failing.includes(classId));
  if (!info?.shared) return null;
  if (info.failed) {
    return (
      <>
        <button type="button" className="pill pill-btn" onClick={() => setOpen(true)}><i className="pill-dot" aria-hidden="true" />{vi.sync.failed(info.failed)}</button>
        <FailedOpsSheet classId={classId} open={open} onClose={() => setOpen(false)} />
      </>
    );
  }
  const text = info.lost ? vi.sync.lostAccess : sending && info.pending ? vi.sync.sending : failing && info.pending ? vi.sync.waiting : undefined;
  return <StatusPill text={text} />;
}
