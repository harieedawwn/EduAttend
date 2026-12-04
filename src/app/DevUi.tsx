// Hidden demo route /#/dev/ui: Sheet, Toast, Segmented, Count, Stamp with sounds. Dev aid only; copy here is not user-facing.
import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import { vi } from '../constants/vi';
import { Button, Count, Segmented, Sheet, Stamp, StatusPill, useToast, Field } from '../ui';

const LONG = 'Nguyễn Phạm Hoàng Bảo Ngọc';

export function DevUi() {
  const [open, setOpen] = useState(false);
  const [seg, setSeg] = useState<'map' | 'list'>('map');
  const [n, setN] = useState(42);
  const [stamp, setStamp] = useState<string | null>(null);
  const toast = useToast();
  return (
    <main className="page">
      <header className="top"><Link href="/" className="icon-btn" aria-label={vi.common.back}><ArrowLeft size={20} strokeWidth={1.75} /></Link><h1 className="grow">UI</h1><StatusPill text={vi.sync.waiting} /></header>
      <div className="demo-stack">
        <Segmented label={vi.session.viewList} value={seg} onChange={setSeg} options={[{ value: 'map', label: vi.session.viewGroup }, { value: 'list', label: vi.session.viewList }]} />
        <div className="row list"><Count value={n} total={45} /><Button sound="select" onClick={() => setN((x) => (x >= 45 ? 40 : x + 1))}>{vi.mark.setPresent}</Button></div>
        <Button variant="primary" sound="tap" onClick={() => setOpen(true)}>{LONG}</Button>
        <Button sound="select" onClick={() => toast.show(vi.mark.toast(vi.mark.status.abs_unex, LONG), () => toast.show(vi.common.undo))}>{vi.mark.status.abs_unex}</Button>
        <Button sound="commit" onClick={() => setStamp(vi.session.closed('07:20'))}>{vi.session.close}</Button>
        {stamp && <div><Stamp key={stamp + n} text={stamp} /></div>}
        <Field label={vi.onboarding.className} placeholder={vi.onboarding.classNamePh} />
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={LONG}>
        <p style={{ margin: 0, color: 'var(--ink-2)' }}>{vi.mark.groupDesk(2, 3)}</p>
        <Button size="sheet" sound="select" onClick={() => { setOpen(false); toast.show(vi.mark.toast(vi.mark.status.late_ex, LONG), () => undefined); }}>{vi.mark.lateAt('07:18')}</Button>
        <Button size="sheet" sound="select" onClick={() => setOpen(false)}>{vi.mark.absent}</Button>
      </Sheet>
    </main>
  );
}
