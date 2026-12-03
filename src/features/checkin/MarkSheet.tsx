// The mark sheet, exactly as the preview: name, "Tổ 2, bàn 3", current chip; reasons; late pair; absent pair; Có mặt.
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '../../ui';
import { vi } from '../../constants/vi';
import { sound } from '../../sound/sound';
import { hhmm } from '../../db/ids';
import type { Flag } from '../../lib/attention';
import type { Mark, MarkStatus, Reason, Student } from '../../types/attendance';
import { chipText, deskLabel, exception } from './status';

interface Props {
  student?: Student;
  mark?: Mark;
  flags?: Flag[];
  onPick: (status: MarkStatus, reason: Reason | undefined, time: string | undefined) => void;
  onClose: () => void;
  /** scan mode: an unmarked student is "chưa quét", so Có mặt must be offered too */
  offerPresent?: boolean;
}

const REASONS: Reason[] = ['om', 'gia_dinh', 'khac'];

export function MarkSheet({ student, mark, flags, onPick, onClose, offerPresent }: Props) {
  // keep the last student while the sheet slides away
  const last = useRef<{ s?: Student; m?: Mark; f?: Flag[] }>({});
  if (student) last.current = { s: student, m: mark, f: flags };
  const { s, m, f } = last.current;
  const [reason, setReason] = useState<Reason | undefined>();
  const [time, setTime] = useState(hhmm());
  useEffect(() => { if (student) { setReason(mark?.reason); setTime(hhmm()); } }, [student, mark?.reason]);
  const ex = exception(m);
  const pick = (st: MarkStatus) => { sound.play('select'); onPick(st, st === 'present' ? undefined : reason, st.startsWith('late') ? time : undefined); };
  const btn = (st: MarkStatus, cls: string, label: string) => (
    <button type="button" className={`mk-b ${cls}`} aria-pressed={ex === st} onClick={() => pick(st)}>{label}</button>
  );
  return (
    <Sheet open={!!student} onClose={onClose} title={s?.name ?? ''}>
      <div className="mk-h">
        <span className="mk-sub">{s ? deskLabel(s) : ''}</span>
        {ex && m && <span className="chip num" data-s={ex}>{chipText(m)}</span>}
      </div>
      {f?.map((x) => <p key={x.text} className={`mk-flag${x.severe ? ' severe' : ''}`}><i className="flag" aria-hidden="true" />{x.text}</p>)}
      <p className="mk-lab">{vi.mark.reason}</p>
      <div className="mk-reasons">
        {REASONS.map((r) => (
          <button key={r} type="button" aria-pressed={reason === r} onClick={() => { sound.play('toggle'); setReason(reason === r ? undefined : r); }}>{vi.mark.reasons[r]}</button>
        ))}
      </div>
      <p className="mk-lab num">{vi.mark.lateAt(time)}</p>
      <div className="mk-pair">{btn('late_ex', 'b-late', vi.mark.excused)}{btn('late_unex', 'b-late', vi.mark.unexcused)}</div>
      <p className="mk-lab">{vi.mark.absent}</p>
      <div className="mk-pair">{btn('abs_ex', 'b-ex', vi.mark.excused)}{btn('abs_unex', 'b-unex', vi.mark.unexcused)}</div>
      {(ex || (offerPresent && !m)) && <button type="button" className="mk-present" onClick={() => pick('present')}>{vi.mark.setPresent}</button>}
    </Sheet>
  );
}
