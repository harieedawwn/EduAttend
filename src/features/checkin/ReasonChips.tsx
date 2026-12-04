// Multi-select reason chips + one-line note (spec v2 §2, §4.3). Shared by the mark sheet and "Nghỉ nhiều ngày".
import { Field } from '../../ui';
import { vi } from '../../constants/vi';
import { sound } from '../../sound/sound';
import { ABSENCE_REASONS, LATE_REASONS } from '../../lib/reasons';
import { NOTE_MAX, type ReasonCode } from '../../types/attendance';

export type ReasonSet = 'absent' | 'late';

/** Keep only the codes that belong to a set (gia_dinh and khac are in both). */
export const inSet = (codes: readonly ReasonCode[], set: ReasonSet) => codes.filter((c) => (set === 'late' ? LATE_REASONS : ABSENCE_REASONS).includes(c));

interface Props { set: ReasonSet; reasons: readonly ReasonCode[]; note: string; onReasons: (r: ReasonCode[]) => void; onNote: (n: string) => void }

export function ReasonChips({ set, reasons, note, onReasons, onNote }: Props) {
  const toggle = (c: ReasonCode) => { sound.play('toggle'); onReasons(reasons.includes(c) ? reasons.filter((x) => x !== c) : [...reasons, c]); };
  return (
    <>
      <div className="mk-reasons" role="group" aria-label={vi.mark.reason}>
        {(set === 'late' ? LATE_REASONS : ABSENCE_REASONS).map((c) => (
          <button key={c} type="button" aria-pressed={reasons.includes(c)} onClick={() => toggle(c)}>{vi.mark.codes[c]}</button>
        ))}
      </div>
      <Field label={vi.mark.noteLabel} className="mk-note" value={note} maxLength={NOTE_MAX} placeholder={vi.mark.notePlaceholder} autoComplete="off" enterKeyHint="done" onChange={(e) => onNote(e.target.value)} />
    </>
  );
}
