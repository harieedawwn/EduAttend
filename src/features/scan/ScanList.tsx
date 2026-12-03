// Under the camera: students still to scan (tap = mark sheet, for those without a card) and the ones already marked.
import { memo } from 'react';
import { vi } from '../../constants/vi';
import { chipText, exception } from '../checkin/status';
import type { Mark, Student } from '../../types/attendance';

interface Props {
  students: Student[];
  marks: Map<string, Mark>;
  match?: Set<string>;
  onPick: (s: Student) => void;
}

export const ScanList = memo(function ScanList({ students, marks, match, onPick }: Props) {
  const vis = match ? students.filter((s) => match.has(s.id)) : students;
  const todo = vis.filter((s) => !marks.has(s.id));
  const done = vis.filter((s) => marks.has(s.id));
  const totalTodo = students.filter((s) => !marks.has(s.id)).length;
  return (
    <div className="scan-lists">
      <section aria-label={vi.scan.unscanned(totalTodo)}>
        <h3 className="grp-h"><span>{vi.scan.unscanned(totalTodo)}</span></h3>
        <p className="scan-hint">{vi.scan.manual}</p>
        <div className="list">
          {todo.map((s) => (
            <button key={s.id} type="button" className="ck-row" onClick={() => onPick(s)}>
              <span className="ck-row-n">{s.name}</span>
              <span className="scan-grp num">{vi.session.groupHeader(s.group)}</span>
            </button>
          ))}
          {!todo.length && <p className="ck-none">{match ? vi.roster.nothing : vi.scan.allDone}</p>}
        </div>
      </section>
      {done.length > 0 && (
        <section aria-label={vi.scan.scanned(students.length - totalTodo)}>
          <h3 className="grp-h"><span>{vi.scan.scanned(students.length - totalTodo)}</span></h3>
          <div className="list">
            {done.map((s) => {
              const m = marks.get(s.id)!;
              return (
                <button key={s.id} type="button" className="ck-row" onClick={() => onPick(s)}>
                  <span className="ck-row-n">{s.name}</span>
                  <span className="chip num" data-s={exception(m)}>{exception(m) ? chipText(m) : `${vi.mark.status.present}${m.time ? ` ${m.time}` : ''}`}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
});
