// Thống kê (spec v2 §5): HK1 / HK2 / Cả năm table, 45-buổi warning (THCS/THPT), "Cần chú ý" list.
import { useMemo, useState } from 'react';
import { useRoute } from 'wouter';
import { vi } from '../../../constants/vi';
import { Segmented } from '../../../ui';
import { localDate } from '../../../db/ids';
import { YEAR_MAX, YEAR_WARN } from '../../../lib/attention';
import { useClassData } from '../useClassData';
import { attentionList, termStats, type Term } from './termStats';
import './stats.css';

const t = vi.desktop.stats;
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const dmy = (d: string) => `${dm(d)}/${d.slice(0, 4)}`;

export function StatsPage() {
  const [, p] = useRoute('/c/:id/stats');
  const data = useClassData(p?.id ?? '');
  const today = localDate();
  const [term, setTerm] = useState<Term>(() => 'year');
  const input = useMemo(() => (data ? { ...data, today } : null), [data, today]);
  const st = useMemo(() => (input ? termStats(input, term) : null), [input, term]);
  const year = useMemo(() => (input ? new Map(termStats(input, 'year').rows.map((r) => [r.student.id, r.total])) : null), [input]);
  const att = useMemo(() => (input ? attentionList(input, term) : []), [input, term]);
  if (!data || !st || !year) return <main className="desk-page" aria-busy="true" />;
  const thcs = data.cls.settings.level === 'thcs_thpt';

  return (
    <main className="desk-page st-page">
      <header className="bk-bar">
        <h1 className="bk-title">{t.title}</h1>
        <Segmented value={term} onChange={(v) => setTerm(v as Term)} label={t.title}
          options={[{ value: 'hk1', label: t.terms.hk1 }, { value: 'hk2', label: t.terms.hk2 }, { value: 'year', label: t.terms.year }]} />
        <span className="bk-detail num">{dmy(st.from)} – {dmy(st.to)} · {t.held(st.held)}</span>
      </header>
      <div className="st-grid">
        <div className="st-wrap list">
          <table className="rp-table st-table num">
            <thead><tr>
              <th>{t.cols.stt}</th><th className="rp-name">{t.cols.name}</th>
              <th>{t.cols.ex}</th><th>{t.cols.unex}</th><th>{t.cols.total}</th><th>{t.cols.late}</th>
            </tr></thead>
            <tbody>
              {st.rows.map((r, k) => {
                const y = year.get(r.student.id) ?? 0;
                const warn = thcs && y >= YEAR_MAX ? 'rp-red' : thcs && y >= YEAR_WARN ? 'rp-amber' : r.total ? '' : 'rp-0';
                return (
                  <tr key={r.student.id}>
                    <td className="rp-0">{k + 1}</td>
                    <td className="rp-name">{r.student.name}</td>
                    <td className={r.ex ? 'rp-ex' : 'rp-0'}>{r.ex}</td>
                    <td className={r.unex ? 'rp-unex' : 'rp-0'}>{r.unex}</td>
                    <td className={warn}>{r.total}</td>
                    <td className={r.late ? 'rp-late' : 'rp-0'}>{r.late}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <aside className="st-side">
          <h2 className="h2">{t.attention}</h2>
          <div className="list">
            {att.length === 0 ? <div className="row"><span className="row-t pp-note">{t.noAttention}</span></div> : att.map((a) => (
              <div key={a.student.id} className="row">
                <span className="row-t"><strong>{a.student.name}</strong>
                  {a.run >= 2 && a.runEnd && <span className="row-s">{t.unexRun(a.run, dm(a.runEnd))}</span>}
                  {a.year > 0 && <span className={`row-s${a.severe ? ' st-severe' : ''}`}>{t.yearAbsent(a.year)}</span>}
                </span>
              </div>
            ))}
          </div>
          {thcs && <p className="pp-note">{t.warn45}</p>}
        </aside>
      </div>
    </main>
  );
}
