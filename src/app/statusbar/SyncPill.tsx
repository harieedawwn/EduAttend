// Top-bar sync pill (product.md §8): nothing when synced; "Đang gửi…" while a request runs;
// "Chờ có mạng" when changes are waiting and the network (or server) is not answering; lost access is permanent.
import { vi } from '../../constants/vi';
import { useLive } from '../../features/home/useClasses';
import { db } from '../../db/schema';
import { useSyncUi } from '../../sync/engine';
import { StatusPill } from '../../ui';

export function SyncPill({ classId }: { classId: string }) {
  const info = useLive(async () => {
    const c = await db.classes.get(classId);
    return { shared: !!c?.token, lost: !!c?.lostAccess, pending: await db.outbox.where('classId').equals(classId).count() };
  }, [classId]);
  const sending = useSyncUi((s) => s.sending.includes(classId));
  const failing = useSyncUi((s) => s.failing.includes(classId));
  if (!info?.shared) return null;
  const text = info.lost ? vi.sync.lostAccess : sending && info.pending ? vi.sync.sending : failing && info.pending ? vi.sync.waiting : undefined;
  return <StatusPill text={text} />;
}
