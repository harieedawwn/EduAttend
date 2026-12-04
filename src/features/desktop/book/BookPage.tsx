// Sổ chuyên cần (spec v2 §5): month grid, view-only by default; "Chỉnh sửa sổ" → edit mode with Undo and Xong.
import { useCallback, useMemo, useState } from 'react';
import { useRoute } from 'wouter';
import { ChevronLeft, ChevronRight, PencilLine, Undo2 } from 'lucide-react';
import { vi } from '../../../constants/vi';
import { Button, useToast } from '../../../ui';
import { hhmm, localDate } from '../../../db/ids';
import { editCells, undoRange, type CellEdit, type RangeResult } from '../../../db/actions';
import { reasonsOf } from '../../../lib/reasons';
import { useClassData } from '../useClassData';
import { bookMonth } from './bookModel';
import { BookGrid } from './BookGrid';
import type { Sel } from './selection';
import './book.css';

const t = vi.desktop.book;
const dmy = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const shift = (y: number, m: number, by: number) => { const k = y * 12 + (m - 1) + by; return { year: Math.floor(k / 12), month: (k % 12) + 1 }; };

export function BookPage() {
  const [, p] = useRoute('/c/:id/book');
  const classId = p?.id ?? '';
  const data = useClassData(classId);
  const toast = useToast();
  const today = localDate();
  const [ym, setYm] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }));
  const [editing, setEditing] = useState(false);
  const [sel, setSel] = useState<Sel | null>(null);
  const [undo, setUndo] = useState<RangeResult[]>([]);
  const [saved, setSaved] = useState('');
  const model = useMemo(() => (data ? bookMonth({ ...data, ...ym, today }) : null), [data, ym, today]);
  const who = useMemo(() => new Map(data?.members.map((m) => [m.id, m.name]) ?? []), [data?.members]);
  const name = useCallback((by: string) => who.get(by) ?? vi.report.unknownWho, [who]);
  const editedTitle = useCallback((by: string, ms: number) => t.editedBy(name(by), `${hhmm(new Date(ms))} ${dmy(localDate(new Date(ms)))}`), [name]);

  const onEdit = useCallback((cells: CellEdit[]) => {
    void editCells(classId, cells, data?.cls.myMemberId ?? 'local', today).then((r) => {
      if (r.marks.length) { setUndo((u) => [...u, r]); setSaved(t.saved(r.marks.length)); }
      if (r.skipped) toast.show(t.skipped(r.skipped));
    });
  }, [classId, data?.cls.myMemberId, today, toast]);
  const onUndo = useCallback(() => {
    const last = undo[undo.length - 1];
    if (!last) return;
    setUndo(undo.slice(0, -1));
    setSaved(t.undone);
    void undoRange(last);
  }, [undo]);

  if (!data || !model) return <main className="desk-page" aria-busy="true" />;
  const go = (by: number) => { setYm(shift(ym.year, ym.month, by)); setSel(null); };
  const finish = () => { setEditing(false); setUndo([]); setSaved(''); };

  const row = sel ? model.rows[sel.focus.r] : undefined;
  const day = sel ? model.days[sel.focus.c] : undefined;
  const m = row && sel ? row.cells[sel.focus.c] : undefined;
  const state = !day ? '' : day.kind === 'closed' ? t.dayState.closed(name(day.session?.closedBy ?? ''), day.session?.closedAt ? hhmm(new Date(day.session.closedAt)) : '')
    : t.dayState[day.kind];
  const detail = row && day ? [
    row.student.name,
    t.day(vi.date.weekday[day.wd]!, dmy(day.date)),
    day.kind === 'sunday' || day.kind === 'holiday' || day.kind === 'future' ? '' : `${t.status[m?.status ?? 'present']}${m?.time ? ` ${t.at(m.time)}` : ''}`,
    m ? reasonsOf(m).map((c) => vi.mark.codes[c]).join(', ') : '',
    m?.note ? `“${m.note}”` : '',
    state,
  ].filter(Boolean).join(' · ') : t.pickCell;

  return (
    <main className={`desk-page bk-page${editing ? ' is-editing' : ''}`}>
      <header className="bk-bar">
        <h1 className="bk-title">{t.title}</h1>
        <div className="bk-month">
          <button type="button" className="icon-btn" aria-label={t.prevMonth} onClick={() => go(-1)}><ChevronLeft size={20} strokeWidth={1.75} /></button>
          <strong className="num">{vi.report.month(ym.month, ym.year)}</strong>
          <button type="button" className="icon-btn" aria-label={t.nextMonth} onClick={() => go(1)}><ChevronRight size={20} strokeWidth={1.75} /></button>
        </div>
        <span className="grow" />
        {editing ? (
          <>
            <span className="bk-flag">{t.editing}</span>
            {saved && <span className="bk-saved" role="status">{saved}</span>}
            <Button onClick={onUndo} disabled={!undo.length} sound="undo"><Undo2 size={18} strokeWidth={1.75} aria-hidden="true" /> {t.undo}</Button>
            <Button variant="primary" onClick={finish}>{t.done}</Button>
          </>
        ) : (
          <Button onClick={() => setEditing(true)}><PencilLine size={18} strokeWidth={1.75} aria-hidden="true" /> {t.edit}</Button>
        )}
      </header>
      <p className="bk-detail" aria-live="polite">{editing ? t.keys : detail}</p>
      {model.rows.length === 0 ? <p className="pp-note">{t.noStudents}</p> : (
        <BookGrid model={model} label={t.grid(data.cls.name, ym.month, ym.year)} editing={editing} sel={sel} onSel={setSel}
          onEdit={onEdit} onUndo={onUndo} editedTitle={editedTitle} today={today} />
      )}
    </main>
  );
}
