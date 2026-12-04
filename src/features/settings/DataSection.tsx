// Cài đặt → Dữ liệu (spec v2 §3, §7): what is stored where, a notice for parents to copy,
// school merge, backup / restore and the new-year flow.
import { useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Sheet, useToast } from '../../ui';
import { saveFile } from '../../platform/saveFile';
import { backupFileName, buildBackup, parseBackup } from '../../db/backup';
import { mergeBackup } from '../../db/actions';
import { SchoolMerge } from '../school/SchoolMerge';
import { NewYear } from '../school/NewYear';

export function DataSection() {
  const [open, setOpen] = useState<'where' | 'merge' | 'year'>();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const t = vi.settings.data;
  const B = vi.school.backup;
  const copy = async () => { try { await navigator.clipboard.writeText(t.notice); toast.show(vi.common.copied); } catch { /* the text is selectable */ } };
  const backup = async () => {
    const b = await buildBackup();
    if (!b.classes.length) { toast.show(B.none); return; }
    const r = await saveFile(backupFileName(), new Blob([JSON.stringify(b)], { type: 'application/json' }), 'application/json');
    if (r !== 'cancelled') toast.show(r === 'open-in-browser' ? vi.report.openInBrowser : B.saved);
  };
  const restore = async (f: File | undefined) => {
    if (file.current) file.current.value = '';
    if (!f) return;
    const b = parseBackup(await f.text());
    if (!b) { toast.show(B.restoreBad); return; }
    const r = await mergeBackup(b.classes);
    toast.show(B.restoreOk(r.classes, r.added, r.kept));
  };
  const row = (label: string, onClick: () => void) => (
    <button type="button" className="row" onClick={onClick}><span className="row-t">{label}</span><ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" /></button>
  );
  return (
    <>
      <h2 className="h2">{t.title}</h2>
      <div className="list">
        {row(t.open, () => setOpen('where'))}
        {row(vi.school.merge.title, () => setOpen('merge'))}
        {row(t.backup, () => void backup())}
        {row(t.restore, () => file.current?.click())}
        {row(t.newYear, () => setOpen('year'))}
      </div>
      <input ref={file} type="file" hidden accept=".json,application/json" onChange={(e) => void restore(e.target.files?.[0])} />
      <Sheet open={open === 'where'} onClose={() => setOpen(undefined)} title={t.title}>
        <ul className="data-where">{t.where.map((line) => <li key={line}>{line}</li>)}</ul>
        <h3 className="data-h">{t.noticeTitle}</h3>
        <p className="data-notice">{t.notice}</p>
        <Button variant="primary" size="sheet" block onClick={() => void copy()}>{t.copyNotice}</Button>
        <Button size="sheet" block onClick={() => setOpen(undefined)}>{vi.common.done}</Button>
      </Sheet>
      <SchoolMerge open={open === 'merge'} onClose={() => setOpen(undefined)} />
      <NewYear open={open === 'year'} onClose={() => setOpen(undefined)} />
    </>
  );
}
