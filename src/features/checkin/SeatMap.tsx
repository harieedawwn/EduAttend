// "Sơ đồ bàn": Bảng bar, dãy = columns, bàn = rows. Seats keep their size when marked (no layout shift).
import { memo, useRef } from 'react';
import { vi } from '../../constants/vi';
import type { Flag } from '../../lib/attention';
import type { ClassSettings, Mark, Seat, Student } from '../../types/attendance';
import { exception, seatKey, seatLine } from './status';
import { moveSeatFocus, useSeatFit } from './useSeatFit';

interface Props {
  students: Student[];
  settings: ClassSettings;
  marks: Map<string, Mark>;
  short: Map<string, string>;
  flags: Map<string, Flag[]>;
  /** ids matching the search; undefined = no search */
  match?: Set<string>;
  /** arrange mode: selected student id ('' = none yet); undefined = normal mode */
  arrange?: string;
  pop?: { id: string; n: number };
  /** show only dãy that have students (tổ trưởng sees one tổ) */
  compact?: boolean;
  onSeat: (s: Student | undefined, seat: Seat) => void;
}

export const SeatMap = memo(function SeatMap({ students, settings, marks, short, flags, match, arrange, pop, compact, onSeat }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const at = new Map<string, Student>();
  let cols = settings.groups, rows = settings.desksPerColumn, per: number = settings.seatsPerDesk;
  for (const s of students) {
    if (!s.seat) continue;
    at.set(seatKey(s.seat.col, s.seat.row, s.seat.pos), s);
    cols = Math.max(cols, s.seat.col + 1); rows = Math.max(rows, s.seat.row + 1); per = Math.max(per, s.seat.pos + 1);
  }
  const colList = compact
    ? [...new Set(students.flatMap((s) => (s.seat ? [s.seat.col] : [])))].sort((a, b) => a - b)
    : Array.from({ length: cols }, (_, c) => c);
  useSeatFit(ref, rows);
  const desks = [];
  for (let r = 0; r < rows; r++) {
    for (const [ci, c] of colList.entries()) {
      const seats = [];
      for (let p = 0; p < per; p++) {
        const st = at.get(seatKey(c, r, p));
        const seat = { col: c, row: r, pos: p };
        if (!st) {
          seats.push(arrange !== undefined
            ? <button key={p} type="button" className="seat seat-empty" aria-label={vi.session.emptySeat} onClick={() => onSeat(undefined, seat)} />
            : <span key={p} className="seat seat-empty" aria-hidden="true" />);
          continue;
        }
        const m = marks.get(st.id), ex = exception(m), fl = flags.get(st.id);
        const label = [st.name, ex ? vi.mark.status[ex] : '', fl?.[0]?.text ?? ''].filter(Boolean).join(', ');
        seats.push(
          <button
            key={`${p}-${pop?.id === st.id ? pop.n : 0}`}
            type="button"
            className={`seat${pop?.id === st.id ? ' pop' : ''}${match && !match.has(st.id) ? ' dim' : ''}${arrange === st.id ? ' picked' : ''}`}
            data-s={ex}
            aria-label={label}
            aria-pressed={arrange !== undefined ? arrange === st.id : undefined}
            onClick={() => onSeat(st, seat)}
          >
            {fl && <i className={`flag${fl.some((f) => f.severe) ? ' severe' : ''}`} aria-hidden="true" />}
            <span className="seat-n">{short.get(st.id)}</span>
            {ex && m && <i className="seat-t num" aria-hidden="true">{seatLine(m)}</i>}
          </button>,
        );
      }
      desks.push(<div key={`${c}-${r}`} className="desk" style={{ gridColumn: ci + 1, gridRow: r + 2 }}>{seats}</div>);
    }
  }
  return (
    <div className="map" ref={ref} onKeyDown={(e) => { if (!e.altKey && !e.ctrlKey && !e.metaKey && moveSeatFocus(e.currentTarget, e.key)) e.preventDefault(); }}>
      <div className="board">{vi.session.board}</div>
      <div className="map-scroll">
        <div className="desks" data-many={colList.length >= 5 ? '' : undefined} style={{ gridTemplateColumns: `repeat(${colList.length}, minmax(var(--colmin), ${compact ? '240px' : '1fr'}))` }}>
          {colList.map((c, ci) => <div key={c} className="desks-h" style={{ gridColumn: ci + 1, gridRow: 1 }}>{vi.session.groupHeader(c + 1)}</div>)}
          {desks}
        </div>
      </div>
    </div>
  );
});
