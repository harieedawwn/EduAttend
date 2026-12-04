// Cài đặt → Dữ liệu (spec v2 §3): what is stored where, a notice for parents to copy,
// and the backup / restore / new-year entries that P24 wires up.
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Sheet, useToast } from '../../ui';

export function DataSection() {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const t = vi.settings.data;
  const copy = async () => { try { await navigator.clipboard.writeText(t.notice); toast.show(vi.common.copied); } catch { /* the text is selectable */ } };
  return (
    <>
      <h2 className="h2">{t.title}</h2>
      <div className="list">
        <button type="button" className="row" onClick={() => setOpen(true)}>
          <span className="row-t">{t.open}</span><ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
        {[t.backup, t.restore, t.newYear].map((label) => (
          <div key={label} className="row data-soon" aria-disabled="true">
            <span className="row-t">{label}<span className="row-s">{t.soon}</span></span>
          </div>
        ))}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={t.title}>
        <ul className="data-where">{t.where.map((line) => <li key={line}>{line}</li>)}</ul>
        <h3 className="data-h">{t.noticeTitle}</h3>
        <p className="data-notice">{t.notice}</p>
        <Button variant="primary" size="sheet" block onClick={() => void copy()}>{t.copyNotice}</Button>
        <Button size="sheet" block onClick={() => setOpen(false)}>{vi.common.done}</Button>
      </Sheet>
    </>
  );
}
