// "Danh sách": one flat list, STT · full name (wraps, never ellipsis) · status in words on the right. Rows ≥ 56 px.
import { memo } from 'react';
import type { Flag } from '../../lib/attention';
import type { Mark, Student } from '../../types/attendance';
import { chipText, exception } from './status';

interface Props {
  students: Student[];
  marks: Map<string, Mark>;
  flags: Map<string, Flag[]>;
  pop?: { id: string; n: number };
  onRow: (s: Student) => void;
}

export const NameList = memo(function NameList({ students, marks, flags, pop, onRow }: Props) {
  return (
    <div className="list nl">
      {students.map((s) => {
        const m = marks.get(s.id), ex = exception(m), fl = flags.get(s.id);
        return (
          <button key={`${s.id}-${pop?.id === s.id ? pop.n : 0}`} data-sid={s.id} type="button" className={`ck-row nl-row${pop?.id === s.id ? ' pop' : ''}`} onClick={() => onRow(s)}>
            <span className="nl-n num">{s.order + 1}</span>
            {fl && <i className={`flag${fl.some((f) => f.severe) ? ' severe' : ''}`} role="img" aria-label={fl[0]!.text} />}
            <span className="nl-name">{s.name}</span>
            {ex && m && <span className="chip num" data-s={ex}>{chipText(m)}</span>}
          </button>
        );
      })}
    </div>
  );
});
