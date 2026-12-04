// The register grid. View-only unless `editing`: a click or arrow only picks a cell (details show above);
// in edit mode arrows move, P/K/T/Delete write the picked range, drag selects, Ctrl+Z undoes.
import { memo, useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { vi } from '../../../constants/vi';
import type { CellEdit } from '../../../db/actions';
import { editedAt, letterOf, type BookDay, type BookModel, type BookRow } from './bookModel';
import { ARROWS, at, box, cellsOf, move, statusForKey, type Sel } from './selection';

const t = vi.desktop.book;
const LETTER_CLS = { '': '', P: 'bk-p', K: 'bk-k', T: 'bk-t' } as const;
export const editableDay = (d: BookDay) => d.kind === 'none' || d.kind === 'open' || d.kind === 'closed';

interface RowProps { row: BookRow; r: number; days: BookDay[]; c0: number; c1: number; focusC: number; editedTitle: (by: string, ms: number) => string }

const Row = memo(function Row({ row, r, days, c0, c1, focusC, editedTitle }: RowProps) {
  return (
    <tr>
      <th scope="row" className="bk-stt">{row.stt}</th>
      <th scope="row" className="bk-name" title={row.student.name}>{row.student.name}</th>
      {days.map((d, c) => {
        const m = row.cells[c];
        const l = letterOf(m?.status);
        const ed = editedAt(m, d.session);
        const cls = ['bk-cell', LETTER_CLS[l], d.kind === 'sunday' || d.kind === 'holiday' ? 'bk-off' : d.kind === 'future' ? 'bk-future' : '',
          c >= c0 && c <= c1 ? 'bk-sel' : '', c === focusC ? 'bk-focus' : ''].filter(Boolean).join(' ');
        return (
          <td key={d.date} className={cls} data-r={r} data-c={c} aria-selected={c >= c0 && c <= c1}>
            {l}{ed !== null && <span className="bk-dot" title={editedTitle(m!.by, ed)} />}
          </td>
        );
      })}
      <td className="bk-tot bk-tot-p">{row.ex || ''}</td>
      <td className="bk-tot bk-tot-k">{row.unex || ''}</td>
      <td className="bk-tot bk-tot-t">{row.late || ''}</td>
    </tr>
  );
});

export interface BookGridProps {
  model: BookModel;
  label: string;
  editing: boolean;
  sel: Sel | null;
  onSel: (s: Sel) => void;
  onEdit: (cells: CellEdit[]) => void;
  onUndo: () => void;
  editedTitle: (by: string, ms: number) => string;
  today: string;
}

const posOf = (e: { target: EventTarget }) => {
  const td = (e.target as HTMLElement).closest?.('td[data-r]') as HTMLElement | null;
  return td ? { r: Number(td.dataset.r), c: Number(td.dataset.c) } : null;
};

export function BookGrid({ model, label, editing, sel, onSel, onEdit, onUndo, editedTitle, today }: BookGridProps) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef(false);
  const rows = model.rows.length, cols = model.days.length;
  const b = sel ? box(sel) : null;

  useEffect(() => {
    const up = () => { drag.current = false; };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);
  useEffect(() => {
    if (!sel) return;
    ref.current?.querySelector(`td[data-r="${sel.focus.r}"][data-c="${sel.focus.c}"]`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [sel]);

  const write = (key: string) => {
    if (!sel || statusForKey(key) === null) return false;
    const edits: CellEdit[] = [];
    for (const p of cellsOf(sel)) {
      const row = model.rows[p.r], day = model.days[p.c];
      if (!row || !day || !editableDay(day)) continue;
      edits.push({ studentId: row.student.id, date: day.date, status: statusForKey(key, row.cells[p.c]?.status)! });
    }
    if (edits.length) onEdit(edits);
    return true;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!rows) return;
    const arrow = ARROWS[e.key];
    if (arrow) {
      e.preventDefault();
      onSel(sel ? move(sel, arrow[0], arrow[1], rows, cols, editing && e.shiftKey) : at({ r: 0, c: 0 }));
      return;
    }
    if (!editing) return; // view-only: nothing below may write
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); onUndo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (write(e.key)) e.preventDefault();
  };
  const onPointerDown = (e: PointerEvent) => {
    const p = posOf(e);
    if (!p) return;
    ref.current?.focus({ preventScroll: true });
    if (editing && e.shiftKey && sel) { onSel({ anchor: sel.anchor, focus: p }); return; }
    onSel(at(p));
    drag.current = editing && e.button === 0;
  };
  const onPointerOver = (e: PointerEvent) => {
    if (!drag.current || !sel) return;
    const p = posOf(e);
    if (p && (p.r !== sel.focus.r || p.c !== sel.focus.c)) onSel({ anchor: sel.anchor, focus: p });
  };

  return (
    <div ref={ref} className={`bk-scroll${editing ? ' bk-editing' : ''}`} role="grid" aria-label={label} aria-multiselectable={editing} tabIndex={0}
      onKeyDown={onKeyDown} onPointerDown={onPointerDown} onPointerOver={onPointerOver}>
      <table className="bk num">
        <thead>
          <tr>
            <th className="bk-stt">{t.stt}</th>
            <th className="bk-name">{t.name}</th>
            {model.days.map((d) => (
              <th key={d.date} className={`bk-day${d.kind === 'sunday' || d.kind === 'holiday' ? ' bk-off' : ''}${d.date === today ? ' bk-today' : ''}`}>
                <span className="bk-d">{d.d}</span><span className="bk-wd">{t.wd[d.wd]}</span>
              </th>
            ))}
            <th className="bk-tot bk-tot-p" title={t.totalsTitle.ex}>{t.totals.ex}</th>
            <th className="bk-tot bk-tot-k" title={t.totalsTitle.unex}>{t.totals.unex}</th>
            <th className="bk-tot bk-tot-t" title={t.totalsTitle.late}>{t.totals.late}</th>
          </tr>
        </thead>
        <tbody>
          {model.rows.map((row, r) => {
            const inR = b && r >= b.r0 && r <= b.r1;
            return <Row key={row.student.id} row={row} r={r} days={model.days} c0={inR ? b.c0 : -1} c1={inR ? b.c1 : -2}
              focusC={sel && sel.focus.r === r ? sel.focus.c : -1} editedTitle={editedTitle} />;
          })}
        </tbody>
      </table>
    </div>
  );
}
