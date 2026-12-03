// Top of the session: nav icons, class name, "Sáng thứ Năm, 03/12" (opens the slot picker), count, stamp.
import { Link } from 'wouter';
import { ArrowLeft, ArrowLeftRight, BarChart3, ChevronDown, QrCode, Settings, Users } from 'lucide-react';
import { Count, Stamp } from '../../ui';
import { SyncPill } from '../../app/statusbar/SyncPill';
import { vi } from '../../constants/vi';
import { hhmm } from '../../db/ids';
import type { Session, Slot } from '../../types/attendance';
import { slotLabel } from './SlotSheet';

interface Props {
  classId: string; name: string; date: string; slot: Slot;
  present: number; total: number; session?: Session;
  showBack: boolean; canArrange: boolean; canRoster: boolean; canCards?: boolean; canReport?: boolean;
  onSlot: () => void; onArrange: () => void;
}

const I = { size: 20, strokeWidth: 1.75 } as const;

export function whenText(slot: Slot, date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return vi.session.when(slotLabel(slot), vi.date.weekday[new Date(y!, m! - 1, d!).getDay()]!, `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`);
}

export function SessionHeader(p: Props) {
  const closed = p.session?.status === 'closed' && p.session.closedAt;
  return (
    <header className="ck-head">
      <div className="ck-nav">
        {p.showBack && <Link href="/" className="icon-btn" aria-label={vi.common.back}><ArrowLeft {...I} /></Link>}
        <SyncPill classId={p.classId} />
        <span className="grow" />
        {p.canArrange && <button type="button" className="icon-btn" aria-label={vi.session.arrange} onClick={p.onArrange}><ArrowLeftRight {...I} /></button>}
        {p.canCards && <Link href={`/c/${p.classId}/students`} className="icon-btn" aria-label={vi.students.title}><QrCode {...I} /></Link>}
        {p.canReport && <Link href={`/c/${p.classId}/report`} className="icon-btn" aria-label={vi.report.title}><BarChart3 {...I} /></Link>}
        {p.canRoster && <Link href={`/c/${p.classId}/roster`} className="icon-btn" aria-label={vi.session.roster}><Users {...I} /></Link>}
        <Link href="/settings" className="icon-btn" aria-label={vi.settings.title}><Settings {...I} /></Link>
      </div>
      <div className="ck-title">
        <div className="ck-cls">
          <h1>{p.name}</h1>
          <div className="ck-sub">
            <button type="button" className="ck-when num" onClick={p.onSlot} aria-label={vi.session.slotLabel(whenText(p.slot, p.date))}>
              {whenText(p.slot, p.date)}<ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
            {closed && <Stamp text={vi.session.closed(hhmm(new Date(p.session!.closedAt!)))} />}
          </div>
        </div>
        <div className="ck-count">
          <Count value={p.present} total={p.total} />
          <span className="ck-count-l">{vi.session.present}</span>
        </div>
      </div>
    </header>
  );
}
