// Export dialog (spec v2 §6): template (M1/M2/M3), period, signature date, BGH box; Excel, print/PDF, copy P/K columns.
import { lazy, Suspense, useEffect, useState } from 'react';
import { Copy, FileSpreadsheet, Printer } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Field, Segmented, Sheet, Switch, useToast } from '../../ui';
import { getExportFont, getSchool, EMPTY_SCHOOL, type ExportFont, type SchoolHeader } from '../../db/appSettings';
import { localDate } from '../../db/ids';
import { isNative } from '../../platform/env';
import { saveFile } from '../../platform/saveFile';
import { weekOf } from '../../lib/schoolDays';
import type { LocalClass, Mark, Member, Session, Student } from '../../types/attendance';
import type { PrintDoc } from './print/models';
import type { Term } from './xlsx/period';

const PrintView = lazy(() => import('./print/PrintView').then((m) => ({ default: m.PrintView })));
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const E = vi.exportV2;

type Tpl = 'm1' | 'm2' | 'm3';
export interface ExportData { cls: LocalClass; students: Student[]; sessions: Session[]; marks: Mark[]; members: Member[] }
interface Props { open: boolean; onClose: () => void; data: ExportData; year: number; month: number }

export function ExportDialog({ open, onClose, data, year, month }: Props) {
  const toast = useToast();
  const [tpl, setTpl] = useState<Tpl>('m1');
  const [term, setTerm] = useState<Term>('hk1');
  const [week, setWeek] = useState(localDate());
  const [place, setPlace] = useState('');
  const [signDate, setSignDate] = useState(localDate());
  const [bgh, setBgh] = useState(true);
  const [school, setSchool] = useState<SchoolHeader>(EMPTY_SCHOOL);
  const [font, setFont] = useState<ExportFont>('Times New Roman');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [doc, setDoc] = useState<{ doc: PrintDoc; font: string }>();

  useEffect(() => {
    if (!open) return;
    void getSchool().then((s) => { setSchool(s); setPlace((p) => p || s.diaDanh || ''); });
    void getExportFont().then(setFont);
    setSignDate(localDate());
  }, [open]);

  const opts = { school, font, place: place.trim(), date: signDate || localDate(), bgh };
  const src = { cls: data.cls, students: data.students, sessions: data.sessions, marks: data.marks, members: data.members };
  const ref = week;
  const termRef = `${year}-${String(month).padStart(2, '0')}-15`; // any date inside the school year of the month picked on the report screen

  const run = async (what: () => Promise<void>) => { setBusy(true); setErr(''); try { await what(); } catch { setErr(vi.report.exportFailed); } setBusy(false); };

  const excel = () => run(async () => {
    let bytes: Uint8Array, name: string;
    if (tpl === 'm1') {
      const m = await import('./xlsx/attendanceWorkbook');
      bytes = m.buildAttendanceWorkbook({ ...src, year, month, opts }); name = m.xlsxFileName(data.cls.name, month, year);
    } else if (tpl === 'm2') {
      const m = await import('./xlsx/termWorkbook');
      const { termRange } = await import('./xlsx/period');
      bytes = m.buildTermWorkbook({ ...src, term, ref: termRef, opts }); name = m.termFileName(data.cls.name, term, termRange(data.cls.settings, term, termRef).y0);
    } else {
      const m = await import('./xlsx/weekWorkbook');
      const { isoWeekKey } = await import('./xlsx/period');
      bytes = m.buildWeekWorkbook({ ...src, ref, opts }); name = m.weekFileName(data.cls.name, isoWeekKey(weekOf(ref)[0]!));
    }
    const r = await saveFile(name, new Blob([bytes as BlobPart], { type: XLSX_MIME }), XLSX_MIME);
    toast.show(r === 'open-in-browser' ? vi.report.openInBrowser : vi.report.exported);
  });

  const print = () => run(async () => {
    const m = await import('./print/models');
    const d = tpl === 'm1' ? m.printM1({ ...src, year, month, opts }) : tpl === 'm2' ? m.printM2({ ...src, term, ref: termRef, opts }) : m.printM3({ ...src, ref, opts });
    setDoc({ doc: d, font });
  });

  const copyCols = () => run(async () => {
    const m = await import('./xlsx/termWorkbook');
    await navigator.clipboard.writeText(m.termCopyColumns({ ...src, term, ref: termRef }));
    toast.show(E.copied);
  });

  const tpls = (['m1', 'm2', 'm3'] as Tpl[]).map((v) => ({ value: v, label: E.templates[v] }));
  const terms = (['hk1', 'hk2', 'year'] as Term[]).map((v) => ({ value: v, label: E.terms[v] }));
  const mon = weekOf(week);
  return (
    <>
      <Sheet open={open} onClose={onClose} title={E.title}>
        <div className="ex-body">
          <Segmented label={E.template} value={tpl} options={tpls} onChange={setTpl} />
          {tpl === 'm1' && <p className="pp-note">{vi.report.month(month, year)}</p>}
          {tpl === 'm2' && <Segmented label={E.period} value={term} options={terms} onChange={setTerm} />}
          {tpl === 'm3' && (
            <>
              <Field label={E.week} type="date" value={week} onChange={(e) => e.target.value && setWeek(e.target.value)} />
              <p className="pp-note num">{E.weekLabel(`${mon[0]!.slice(8)}/${mon[0]!.slice(5, 7)}`, `${mon[5]!.slice(8)}/${mon[5]!.slice(5, 7)}`)}</p>
            </>
          )}
          <Field label={E.place} value={place} maxLength={40} onChange={(e) => setPlace(e.target.value)} />
          <Field label={E.signDate} type="date" value={signDate} onChange={(e) => setSignDate(e.target.value)} />
          <div className="row"><span className="row-t">{E.bgh}</span><Switch label={E.bgh} checked={bgh} onChange={setBgh} /></div>
          {!school.tenTruong.trim() && <p className="pp-note">{E.noSchool}</p>}
          {err && <p className="err" role="alert">{err}</p>}
          <Button variant="primary" size="sheet" block disabled={busy || !data.students.length} onClick={() => void excel()}><FileSpreadsheet size={18} strokeWidth={1.75} aria-hidden="true" /> {busy ? vi.report.exporting : E.excel}</Button>
          {!isNative() && <Button size="sheet" block disabled={busy || !data.students.length} onClick={() => void print()}><Printer size={18} strokeWidth={1.75} aria-hidden="true" /> {E.print}</Button>}
          {tpl === 'm2' && <Button size="sheet" block disabled={busy} onClick={() => void copyCols()}><Copy size={18} strokeWidth={1.75} aria-hidden="true" /> {E.copyCols}</Button>}
        </div>
      </Sheet>
      {doc && <Suspense fallback={null}><PrintView doc={doc.doc} font={doc.font} onDone={() => setDoc(undefined)} /></Suspense>}
    </>
  );
}
