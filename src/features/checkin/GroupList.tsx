// "Theo tổ": a list per tổ, header `Tổ 2` + `9/10`, rows 52 px with a status chip.
import { memo } from 'react';
import { vi } from '../../constants/vi';
import type { Flag } from '../../lib/attention';
import { isAbsent, type Mark, type Student } from '../../types/attendance';
import { chipText, exception } from './status';

interface Props {
  students: Student[];
  groups: number[];
  marks: Map<string, Mark>;
  flags: Map<string, Flag[]>;
  match?: Set<string>;
  pop?: { id: string; n: number };
  onRow: (s: Student) => void;
}

export const GroupList = memo(function GroupList({ students, groups, marks, flags, match, pop, onRow }: Props) {
  const shown = groups.map((g) => {
    const all = students.filter((s) => s.group === g);
    return { g, all, rows: match ? all.filter((s) => match.has(s.id)) : all };
  }).filter((x) => x.rows.length || !match);
  if (!shown.length) return <p className="ck-none">{vi.roster.nothing}</p>;
  return (
    <div className="grps">
      {shown.map(({ g, all, rows }) => (
        <section key={g} className="grp" aria-label={vi.session.groupHeader(g)}>
          <h3 className="grp-h"><span>{vi.session.groupHeader(g)}</span><span className="num">{all.filter((s) => !isAbsent(marks.get(s.id)?.status)).length}/{all.length}</span></h3>
          <div className="list">
            {rows.map((s) => {
              const m = marks.get(s.id), ex = exception(m), fl = flags.get(s.id);
              return (
                <button key={`${s.id}-${pop?.id === s.id ? pop.n : 0}`} type="button" className={`ck-row${pop?.id === s.id ? ' pop' : ''}`} onClick={() => onRow(s)}>
                  {fl && <i className={`flag${fl.some((f) => f.severe) ? ' severe' : ''}`} role="img" aria-label={fl[0]!.text} />}
                  <span className="ck-row-n">{s.name}</span>
                  {ex && m && <span className="chip num" data-s={ex}>{chipText(m)}</span>}
                </button>
              );
            })}
            {!rows.length && <p className="ck-none">{vi.roster.emptyGroup}</p>}
          </div>
        </section>
      ))}
    </div>
  );
});
