// Báo cáo (product.md §5 screen 6): month picker, per-student table, Xuất Excel, session history.
import { useMemo, useState } from 'react';
import { Link, useRoute } from 'wouter';
import { ArrowLeft, FileSpreadsheet } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button } from '../../ui';
import { db } from '../../db/schema';
import { hhmm, localDate } from '../../db/ids';
import { useLive } from '../home/useClasses';
import { YEAR_MAX, YEAR_WARN } from '../../lib/attention';
import { inPeriod } from '../../lib/enrolment';
import { monthsWithSessions, monthStats, rate } from './stats';
import { SessionView } from './SessionView';
import { ExportDialog } from './ExportDialog';
import type { Session } from '../../types/attendance';
import './report.css';

const parseKey = (k: string) => ({ year: Number(k.slice(0, 4)), month: Number(k.slice(5, 7)) });
const dmy = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function ReportPage() {
  const [, p] = useRoute('/c/:id/report');
  const classId = p?.id ?? '';
  const data = useLive(async () => {
    const [cls, students, sessions, marks, members] = await Promise.all([
      db.classes.get(classId),
      db.students.where('classId').equals(classId).sortBy('order'),
      db.sessions.where('classId').equals(classId).toArray(),
      db.marks.where('[classId+date]').between([classId, ''], [classId, '￿']).toArray(),
      db.members.where('classId').equals(classId).toArray(),
    ]);
    return cls ? { cls, students, sessions, marks, members } : null; // archived ones too: monthStats keeps those who still belong to the month
  }, [classId]);
  const [pick, setPick] = useState<string>();
  const [open, setOpen] = useState<Session>();
  const [exportOpen, setExportOpen] = useState(false);

  const months = useMemo(() => monthsWithSessions(data?.sessions ?? [], localDate(), data?.cls.settings.schoolYearStart), [data?.sessions]);
  const key = pick ?? months[0] ?? localDate().slice(0, 7);
  const { year, month } = parseKey(key);
  const stats = useMemo(() => (data ? monthStats({ ...data, year, month }) : null), [data, year, month]);
  if (!data || !stats) return <main className="page" aria-busy="true" />;

  const held = stats.sessions.length;
  const thcs = data.cls.settings.level === 'thcs_thpt';
  const who = new Map(data.members.map((m) => [m.id, m.name]));

  return (
    <main className="page">
      <header className="top">
        <Link href={`/c/${classId}`} className="icon-btn" aria-label={vi.common.back}><ArrowLeft size={20} strokeWidth={1.75} /></Link>
        <h1 className="grow">{vi.report.title} {data.cls.name}</h1>
      </header>
      <div className="rp-bar">
        <select className="input rp-month" value={key} aria-label={vi.report.pickMonth} onChange={(e) => setPick(e.target.value)}>
          {months.map((k) => <option key={k} value={k}>{vi.report.month(parseKey(k).month, parseKey(k).year)}</option>)}
        </select>
        <Button onClick={() => setExportOpen(true)} disabled={!stats.rows.length}><FileSpreadsheet size={18} strokeWidth={1.75} aria-hidden="true" /> {vi.exportV2.open}</Button>
      </div>
      <p className="pp-note num">{vi.report.sessionsHeld(held)}</p>

      <div className="rp-wrap list">
        {held === 0 ? <div className="row"><span className="row-t pp-note">{vi.report.empty}</span></div> : (
          <table className="rp-table num">
            <thead><tr>
              <th className="rp-name">{vi.report.cols.name}</th><th>P</th><th>K</th><th>T</th><th>%</th><th>{vi.report.yearShort}</th>
            </tr></thead>
            <tbody>
              {stats.rows.map((r) => {
                const total = r.excused + r.unexcused;
                const yr = thcs && r.year >= YEAR_MAX ? 'rp-red' : thcs && r.year >= YEAR_WARN ? 'rp-amber' : '';
                return (
                  <tr key={r.student.id}>
                    <td className="rp-name">{r.student.name}</td>
                    <td className={r.excused ? 'rp-ex' : 'rp-0'}>{r.excused}</td>
                    <td className={r.unexcused ? 'rp-unex' : 'rp-0'}>{r.unexcused}</td>
                    <td className={r.late ? 'rp-late' : 'rp-0'}>{r.late}</td>
                    <td className={total ? '' : 'rp-0'}>{rate(held, total)}</td>
                    <td className={yr}>{r.year}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <h2 className="rp-h">{vi.report.history}</h2>
      <div className="list">
        {[...stats.sessions].reverse().map((s) => (
          <button key={s.id} type="button" className="row rp-sess" onClick={() => setOpen(s)}>
            <span className="row-t num">{dmy(s.date)}<span className="row-s">{s.closedAt ? vi.report.closedBy(who.get(s.closedBy ?? '') ?? vi.report.unknownWho, hhmm(new Date(s.closedAt))) : ''}</span></span>
          </button>
        ))}
      </div>
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} data={data} year={year} month={month} />
      <SessionView session={open} className={data.cls.name} students={open ? data.students.filter((s) => inPeriod(s, data.cls.createdAt, open.date, open.date)) : []} marks={data.marks} onClose={() => setOpen(undefined)} />
    </main>
  );
}
