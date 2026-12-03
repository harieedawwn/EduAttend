// "N thay đổi không gửi được" (bugs-1.0 #4): the ops the server refused, with Thử lại / Bỏ.
import { vi } from '../../constants/vi';
import { Button, Sheet } from '../../ui';
import { db } from '../../db/schema';
import { discardFailedOps, retryFailedOps } from '../../db/actions';
import { syncClass } from '../../sync/engine';
import { useLive } from '../../features/home/useClasses';
import type { FailedOp } from '../../types/attendance';

function label(op: FailedOp): string {
  const kind = vi.sync.opKind[op.kind];
  const name = op.kind === 'student' ? op.student.name : op.kind === 'class' ? op.cls.name : '';
  return name ? `${kind}: ${name}` : kind;
}

export function FailedOpsSheet({ classId, open, onClose }: { classId: string; open: boolean; onClose: () => void }) {
  const list = useLive(() => db.failedOps.where('classId').equals(classId).toArray(), [classId]) ?? [];
  const retry = async () => { await retryFailedOps(classId); onClose(); void syncClass(classId, true); };
  const drop = async () => { await discardFailedOps(classId); onClose(); };
  return (
    <Sheet open={open} onClose={onClose} title={vi.sync.failedTitle}>
      <div className="list">
        {list.slice(0, 20).map((op) => (
          <div key={op.opId} className="row"><span className="row-t">{label(op)}<span className="row-s">{vi.sync.opReason(op.reason)}</span></span></div>
        ))}
        {list.length > 20 && <div className="row"><span className="row-t row-s">+{list.length - 20}</span></div>}
      </div>
      <Button variant="primary" size="sheet" block onClick={() => void retry()}>{vi.common.retry}</Button>
      <Button size="sheet" block onClick={() => void drop()}>{vi.sync.drop}</Button>
    </Sheet>
  );
}
