// Settings → "Chia sẻ lớp": per class, turn sharing on, see what is waiting, send now, open the people screen.
import { useState } from 'react';
import { Link } from 'wouter';
import { ChevronRight } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button } from '../../ui';
import { db } from '../../db/schema';
import { HAS_API } from '../../sync/api';
import { syncClass, useSyncUi } from '../../sync/engine';
import { shareClass } from '../../sync/share';
import { useLive } from '../home/useClasses';
import type { LocalClass } from '../../types/attendance';

function ClassRow({ c }: { c: LocalClass }) {
  const pending = useLive(() => db.outbox.where('classId').equals(c.id).count(), [c.id]) ?? 0;
  const sending = useSyncUi((s) => s.sending.includes(c.id));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const share = async () => { setBusy(true); setErr(''); const r = await shareClass(c.id); setBusy(false); if (!r.ok) setErr(r.error ?? vi.people.shareFailed); };
  const status = c.lostAccess ? vi.sync.lostAccess : c.keyWait ? vi.sync.keyWait : !c.token ? vi.sync.off : pending ? vi.people.pending(pending) : vi.people.synced;
  return (
    <>
      <div className="row">
        <span className="row-t">{c.name}<span className="row-s">{err || status}</span></span>
        {!c.token && c.myRole === 'owner' && <Button disabled={busy} onClick={() => void share()}>{vi.people.shareClass}</Button>}
        {c.token && !c.lostAccess && <Button disabled={sending} onClick={() => void syncClass(c.id, true)}>{vi.people.syncNow}</Button>}
      </div>
      {c.token && !c.lostAccess && c.myRole === 'owner' && (
        <Link href={`/c/${c.id}/people`} className="row"><span className="row-t">{vi.people.manage}</span><ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" /></Link>
      )}
    </>
  );
}

/** Hidden completely when the build has no server (VITE_API_BASE empty). */
export function SyncSection() {
  const classes = useLive(() => db.classes.toArray());
  if (!HAS_API || !classes?.length) return null;
  return (
    <>
      <h2 className="h2">{vi.sync.section}</h2>
      <div className="list">{classes.filter((c) => !c.sample).map((c) => <ClassRow key={c.id} c={c} />)}</div>
    </>
  );
}
