import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi as vitest } from 'vitest';
import type { CellEdit } from '../../../db/actions';
import type { LocalClass, Mark, Session, Student } from '../../../types/attendance';
import { DEFAULT_SETTINGS } from '../../../db/actions';
import { bookMonth, editedAt, letterOf, type BookModel } from './bookModel';
import { BookGrid } from './BookGrid';
import { at, cellsOf, move, statusForKey, type Sel } from './selection';

const C = 'C1';
const cls: Pick<LocalClass, 'settings' | 'createdAt'> = { settings: DEFAULT_SETTINGS, createdAt: new Date(2026, 7, 1).getTime() };
const NAMES = ['Nguyễn Phạm Hoàng Bảo Ngọc', 'Trần Thị Thu Hà', 'Lê Văn Bình'];
const students: Student[] = Array.from({ length: 50 }, (_, k) => ({ id: `S${k}`, classId: C, name: `${NAMES[k % 3]} ${k}`, group: (k % 4) + 1, order: 50 - k, seat: null, archived: false, hlc: '' }));
const ses = (date: string, status: Session['status'] = 'closed', closedAt = new Date(`${date}T07:20:00`).getTime()): Session =>
  ({ id: `${C}:${date}:S`, classId: C, date, slot: 'S', mode: 'tap', status, hlc: '', ...(status === 'closed' ? { closedAt, closedBy: 'M1' } : {}) });
const hlcAt = (ms: number) => `${ms.toString(36).padStart(9, '0')}.000.dev`;
const mark = (date: string, studentId: string, status: Mark['status'], ms = new Date(`${date}T07:10:00`).getTime()): Mark =>
  ({ sessionId: `${C}:${date}:S`, studentId, classId: C, date, status, by: 'M1', source: 'tap', hlc: hlcAt(ms) });
const sessions = [ses('2026-12-01'), ses('2026-12-02'), ses('2026-12-03', 'holiday'), ses('2026-12-04', 'open')];
const marks = [mark('2026-12-01', 'S49', 'abs_ex'), mark('2026-12-02', 'S49', 'abs_unex', new Date('2026-12-02T15:00:00').getTime()), mark('2026-12-02', 'S48', 'late_ex'), mark('2026-12-04', 'S49', 'abs_unex')];
const model = () => bookMonth({ cls, students, sessions, marks, year: 2026, month: 12, today: '2026-12-04' });

describe('bookMonth', () => {
  it('days carry their kind; rows by STT order; only chốt buổi count in the totals', () => {
    const m = model();
    expect(m.days).toHaveLength(31);
    expect(m.days.slice(0, 7).map((d) => d.kind)).toEqual(['closed', 'closed', 'holiday', 'open', 'future', 'sunday', 'future']);
    expect(m.rows).toHaveLength(50);
    expect(m.rows[0]!.student.id).toBe('S49');
    const r = m.rows[0]!;
    expect(r.cells.slice(0, 4).map((x) => letterOf(x?.status))).toEqual(['P', 'K', '', 'K']);
    expect([r.ex, r.unex, r.late]).toEqual([1, 1, 0]);
    expect(m.rows[1]!.late).toBe(1);
  });
  it('a mark written after chốt is an edit (dot)', () => {
    const m = model();
    expect(editedAt(m.rows[0]!.cells[1], m.days[1]!.session)).not.toBeNull();
    expect(editedAt(m.rows[0]!.cells[0], m.days[0]!.session)).toBeNull();
  });
});

describe('selection', () => {
  it('arrows clamp; shift grows a box', () => {
    const s = move(at({ r: 0, c: 0 }), -1, -1, 50, 31);
    expect(s.focus).toEqual({ r: 0, c: 0 });
    const b = move(move(s, 1, 0, 50, 31, true), 0, 2, 50, 31, true);
    expect(cellsOf(b)).toHaveLength(6);
  });
  it('P/K/T/Delete map to statuses; a late_ex stays late_ex under T', () => {
    expect(['p', 'K', 't', 'Delete', 'Backspace', 'x'].map((k) => statusForKey(k))).toEqual(['abs_ex', 'abs_unex', 'late_unex', 'present', 'present', null]);
    expect(statusForKey('t', 'late_ex')).toBe('late_ex');
  });
});

function Harness({ m, editing, onEdit, onUndo }: { m: BookModel; editing: boolean; onEdit: (c: CellEdit[]) => void; onUndo: () => void }) {
  const [sel, setSel] = useState<Sel | null>(null);
  return <BookGrid model={m} label="sổ" editing={editing} sel={sel} onSel={setSel} onEdit={onEdit} onUndo={onUndo} editedTitle={() => ''} today="2026-12-04" />;
}
const cell = (c: HTMLElement, r: number, col: number) => c.querySelector(`td[data-r="${r}"][data-c="${col}"]`) as HTMLElement;

describe('BookGrid', () => {
  afterEach(cleanup);
  it('view-only: clicks, drags and letters never write', () => {
    const onEdit = vitest.fn(), onUndo = vitest.fn();
    const { container, getByRole } = render(<Harness m={model()} editing={false} onEdit={onEdit} onUndo={onUndo} />);
    const grid = getByRole('grid');
    fireEvent.pointerDown(cell(container, 0, 0));
    fireEvent.pointerOver(cell(container, 3, 3));
    for (const key of ['p', 'k', 't', 'Delete', 'Backspace']) fireEvent.keyDown(grid, { key });
    fireEvent.keyDown(grid, { key: 'z', ctrlKey: true });
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    expect(onEdit).not.toHaveBeenCalled();
    expect(onUndo).not.toHaveBeenCalled();
    expect(cell(container, 1, 0).className).toContain('bk-focus'); // the arrow still moves the picked cell
  });
  it('edit mode: drag a range then type K writes every editable cell (Sunday / holiday / future skipped); Delete = có mặt; Ctrl+Z undoes', () => {
    const onEdit = vitest.fn(), onUndo = vitest.fn();
    const { container, getByRole } = render(<Harness m={model()} editing onEdit={onEdit} onUndo={onUndo} />);
    const grid = getByRole('grid');
    fireEvent.pointerDown(cell(container, 0, 1), { button: 0 });
    fireEvent.pointerOver(cell(container, 1, 6));
    fireEvent.keyDown(grid, { key: 'k' });
    const edits = onEdit.mock.calls[0]![0] as CellEdit[];
    expect(edits.map((e) => e.date.slice(8))).toEqual(['02', '04', '02', '04']);
    expect(edits.every((e) => e.status === 'abs_unex')).toBe(true);
    fireEvent.keyDown(grid, { key: 'ArrowRight' }); // Dec 7: future, nothing to write
    fireEvent.keyDown(grid, { key: 'Delete' });
    expect(onEdit).toHaveBeenCalledTimes(1);
    for (let k = 0; k < 4; k++) fireEvent.keyDown(grid, { key: 'ArrowLeft' });
    fireEvent.keyDown(grid, { key: 'Delete' });
    expect(onEdit.mock.calls[1]![0]).toEqual([{ studentId: 'S48', date: '2026-12-04', status: 'present' }]);
    fireEvent.keyDown(grid, { key: 'z', ctrlKey: true });
    expect(onUndo).toHaveBeenCalledTimes(1);
  });
});
