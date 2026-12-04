// The mark sheet, exactly as the preview: name, "STT 3 · Tổ 2", current chip; reasons; late pair; absent pair; Có mặt.
import { useEffect, useRef, useState } from 'react';
import { Segmented, Sheet } from '../../ui';
import { vi } from '../../constants/vi';
import { sound } from '../../sound/sound';
import { hhmm } from '../../db/ids';
import type { Flag } from '../../lib/attention';
import { reasonsOf } from '../../lib/reasons';
import { isLate, type Mark, type MarkStatus, type ReasonCode, type Student } from '../../types/attendance';
import { ReasonChips, inSet, type ReasonSet } from './ReasonChips';
import { chipText, deskLabel, exception } from './status';

export interface MarkExtra { reasons: ReasonCode[]; note: string; time?: string }

interface Props {
  student?: Student;
  mark?: Mark;
  flags?: Flag[];
  onPick: (status: MarkStatus, extra: MarkExtra) => void;
  /** "Nghỉ nhiều ngày": hand the typed reasons and note over to the range sheet */
  onRange?: (extra: MarkExtra) => void;
  onClose: () => void;
  /** scan mode: an unmarked student is "chưa quét", so Có mặt must be offered too */
  offerPresent?: boolean;
}

const KEYS: Record<string, MarkStatus> = { 1: 'late_ex', 2: 'late_unex', 3: 'abs_ex', 4: 'abs_unex' };
const KEY_OF = Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [v, k])) as Partial<Record<MarkStatus, string>>;

export function MarkSheet({ student, mark, flags, onPick, onRange, onClose, offerPresent }: Props) {
  // keep the last student while the sheet slides away
  const last = useRef<{ s?: Student; m?: Mark; f?: Flag[] }>({});
  if (student) last.current = { s: student, m: mark, f: flags };
  const { s, m, f } = last.current;
  const [reasons, setReasons] = useState<ReasonCode[]>([]);
  const [note, setNote] = useState('');
  const [set, setSet] = useState<ReasonSet>('absent');
  const [time, setTime] = useState(hhmm());
  useEffect(() => {
    if (!student) return;
    setReasons(mark ? reasonsOf(mark) : []); setNote(mark?.note ?? ''); setSet(mark && isLate(mark.status) ? 'late' : 'absent'); setTime(hhmm());
  }, [student, mark]);
  const ex = exception(m);
  const pickRef = useRef<(st: MarkStatus) => void>(() => {});
  useEffect(() => { // keyboard: 1–4 = the four statuses, in the order they appear
    if (!student) return;
    const onKey = (e: KeyboardEvent) => {
      const st = KEYS[e.key];
      if (!st || e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && e.target.closest('input, textarea'))) return;
      e.preventDefault();
      pickRef.current(st);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [student]);
  const extra = (st?: MarkStatus): MarkExtra => ({ reasons: inSet(reasons, st ? (isLate(st) ? 'late' : 'absent') : set), note: note.trim(), ...(st && isLate(st) ? { time } : {}) });
  const pick = (st: MarkStatus) => { sound.play('select'); onPick(st, st === 'present' ? { reasons: [], note: '' } : extra(st)); };
  pickRef.current = pick;
  const btn = (st: MarkStatus, cls: string, label: string) => {
    const k = KEY_OF[st];
    return <button type="button" className={`mk-b ${cls}`} aria-pressed={ex === st} aria-keyshortcuts={k} onClick={() => pick(st)}>{label}{k && <kbd className="mk-k" aria-hidden="true">{k}</kbd>}</button>;
  };
  return (
    <Sheet open={!!student} onClose={onClose} title={s?.name ?? ''}>
      <div className="mk-h">
        <span className="mk-sub">{s ? deskLabel(s) : ''}</span>
        {ex && m && <span className="chip num" data-s={ex}>{chipText(m)}</span>}
      </div>
      {f?.map((x) => <p key={x.text} className={`mk-flag${x.severe ? ' severe' : ''}`}><i className="flag" aria-hidden="true" />{x.text}</p>)}
      <p className="mk-lab num">{vi.mark.lateAt(time)}</p>
      <div className="mk-pair">{btn('late_ex', 'b-late', vi.mark.excused)}{btn('late_unex', 'b-late', vi.mark.unexcused)}</div>
      <p className="mk-lab">{vi.mark.absent}</p>
      <div className="mk-pair">{btn('abs_ex', 'b-ex', vi.mark.excused)}{btn('abs_unex', 'b-unex', vi.mark.unexcused)}</div>
      <div className="mk-why">
        <p className="mk-lab">{vi.mark.reason}</p>
        <Segmented<ReasonSet> label={vi.mark.reason} value={set} onChange={setSet} options={[{ value: 'absent', label: vi.mark.setAbsence }, { value: 'late', label: vi.mark.setLate }]} />
        <ReasonChips set={set} reasons={inSet(reasons, set)} note={note} onReasons={(r) => setReasons([...reasons.filter((c) => !inSet([c], set).length), ...r])} onNote={setNote} />
      </div>
      {onRange && <button type="button" className="mk-range" onClick={() => onRange(extra())}>{vi.mark.multiDay}</button>}
      {(ex || (offerPresent && !m)) && <button type="button" className="mk-present" onClick={() => pick('present')}>{vi.mark.setPresent}</button>}
    </Sheet>
  );
}
