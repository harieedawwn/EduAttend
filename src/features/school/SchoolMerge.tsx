// Gộp sổ kiểm diện các lớp (spec v2 §7): pick many M3 files → one school workbook. Nothing leaves the device.
import { useRef, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Sheet, useToast } from '../../ui';
import { saveFile } from '../../platform/saveFile';
import { getExportFont, getSchool } from '../../db/appSettings';
import { localDate } from '../../db/ids';
import { readMeta } from './readMeta';
import { buildSchoolWorkbook, groupMetas, schoolFileName, type Merged } from './schoolWorkbook';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const M = vi.school.merge;

export function SchoolMerge({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [m, setM] = useState<Merged>();
  const [busy, setBusy] = useState(false);

  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const items = [];
    for (const f of [...files]) items.push({ name: f.name, ...readMeta(new Uint8Array(await f.arrayBuffer())) });
    setM(groupMetas(items));
    setBusy(false);
    if (input.current) input.current.value = '';
  };
  const run = async () => {
    if (!m?.ok) return;
    setBusy(true);
    try {
      const [school, font] = await Promise.all([getSchool(), getExportFont()]);
      const bytes = buildSchoolWorkbook(m, { school, font, date: localDate(), bgh: false, place: school.diaDanh });
      const key = [...m.weeks.keys()].sort()[0]!;
      const r = await saveFile(schoolFileName(key), new Blob([bytes as BlobPart], { type: XLSX_MIME }), XLSX_MIME);
      toast.show(r === 'open-in-browser' ? vi.report.openInBrowser : vi.report.exported);
    } catch { toast.show(vi.report.exportFailed); }
    setBusy(false);
  };
  return (
    <Sheet open={open} onClose={onClose} title={M.title}>
      <div className="ex-body">
        <p className="pp-note">{M.hint}</p>
        <input ref={input} type="file" multiple hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => void pick(e.target.files)} />
        <Button size="sheet" block disabled={busy} onClick={() => input.current?.click()}><FileSpreadsheet size={18} strokeWidth={1.75} aria-hidden="true" /> {M.pick}</Button>
        {m && <p className="pp-note num">{M.read(m.ok, m.skipped.length)}</p>}
        {!!m?.skipped.length && (
          <>
            <h3 className="data-h">{M.skippedTitle}</h3>
            <ul className="data-where">{m.skipped.map((s, i) => <li key={`${s.name}${i}`}><span className="school-file">{s.name}</span> — {s.why}</li>)}</ul>
          </>
        )}
        <Button variant="primary" size="sheet" block disabled={busy || !m?.ok} onClick={() => void run()}>{M.export}</Button>
      </div>
    </Sheet>
  );
}
