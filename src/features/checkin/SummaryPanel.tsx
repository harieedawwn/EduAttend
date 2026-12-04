// Desktop/tablet (≥ 900 px) right panel: who is not here right now, grouped like the report. Tap a name = the same sheet.
import { reasonText } from '../report/copyText';
import { vi } from '../../constants/vi';
import { isLate, type Mark, type MarkStatus, type Student } from '../../types/attendance';

interface Props {
  students: Student[];
  marks: Map<string, Mark>;
  unscanned?: number;
  onPick: (s: Student) => void;
}

const GROUPS: { key: string; title: string; has: (st: MarkStatus) => boolean }[] = [
  { key: 'abs_ex', title: vi.mark.status.abs_ex, has: (st) => st === 'abs_ex' },
  { key: 'abs_unex', title: vi.mark.status.abs_unex, has: (st) => st === 'abs_unex' },
  { key: 'late', title: vi.session.sumLate, has: isLate },
];

export function SummaryPanel({ students, marks, unscanned, onPick }: Props) {
  const lists = GROUPS.map((g) => ({ ...g, rows: students.filter((s) => { const m = marks.get(s.id); return !!m && g.has(m.status); }) }))
    .filter((g) => g.rows.length);
  return (
    <section className="ck-sum" aria-label={vi.session.sumTitle}>
      {!lists.length && !unscanned && <p className="ck-sum-ok">{vi.session.sumAllHere}</p>}
      {!!unscanned && <p className="ck-sum-ok num">{vi.session.sumUnscanned(unscanned)}</p>}
      {lists.map((g) => (
        <div key={g.key} className="ck-sum-g">
          <h2 className="ck-sum-h"><span>{g.title}</span><span className="num">{g.rows.length}</span></h2>
          {g.rows.map((s) => {
            const m = marks.get(s.id)!;
            const sub = [isLate(m.status) ? (g.key === 'late' ? vi.mark.status[m.status] : '') : '', reasonText(m)].filter(Boolean).join(', ');
            return (
              <button key={s.id} type="button" className="ck-sum-r" data-s={m.status} onClick={() => onPick(s)}>
                <span className="ck-sum-n">{s.name}{sub && <span className="row-s">{sub}</span>}</span>
                {isLate(m.status) && m.time && <span className="num ck-sum-t">{m.time}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </section>
  );
}
