// "Nghỉ nhiều ngày": a date range for one student; P or K, same reasons and note; one batch, one undo.
import { useEffect, useMemo, useState } from 'react';
import { Button, Field, Segmented, Sheet } from '../../ui';
import { vi } from '../../constants/vi';
import { schoolDays } from '../../lib/schoolDays';
import type { ReasonCode, Student } from '../../types/attendance';
import { ReasonChips, inSet } from './ReasonChips';

export interface RangeDraft { student: Student; reasons: ReasonCode[]; note: string; from: string }
export type RangeKind = 'abs_ex' | 'abs_unex';

interface Props { draft?: RangeDraft; holidays: ReadonlySet<string>; onApply: (d: RangeDraft, from: string, to: string, kind: RangeKind, reasons: ReasonCode[], note: string) => void; onClose: () => void }

export function RangeSheet({ draft, holidays, onApply, onClose }: Props) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [kind, setKind] = useState<RangeKind>('abs_ex');
  const [reasons, setReasons] = useState<ReasonCode[]>([]);
  const [note, setNote] = useState('');
  useEffect(() => { if (draft) { setFrom(draft.from); setTo(draft.from); setKind('abs_ex'); setReasons(inSet(draft.reasons, 'absent')); setNote(draft.note); } }, [draft]);
  const n = useMemo(() => (from && to ? schoolDays(from, to, holidays).length : 0), [from, to, holidays]);
  const s = draft?.student;
  return (
    <Sheet open={!!draft} onClose={onClose} title={s ? `${vi.mark.range.title}: ${s.name}` : vi.mark.range.title}>
      <div className="rg-row">
        <Field label={vi.mark.range.from} type="date" value={from} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); }} />
        <Field label={vi.mark.range.to} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </div>
      <Segmented<RangeKind> label={vi.mark.range.kind} value={kind} onChange={setKind} options={[{ value: 'abs_ex', label: `${vi.mark.absent} ${vi.mark.excused.toLowerCase()}` }, { value: 'abs_unex', label: `${vi.mark.absent} ${vi.mark.unexcused.toLowerCase()}` }]} />
      <ReasonChips set="absent" reasons={reasons} note={note} onReasons={setReasons} onNote={setNote} />
      <p className="rg-info num" role="status">{n ? vi.mark.range.days(n) : vi.mark.range.none}</p>
      <Button variant="primary" size="sheet" block sound="commit" disabled={!n} onClick={() => draft && onApply(draft, from, to, kind, reasons, note.trim())}>{vi.mark.range.apply}</Button>
    </Sheet>
  );
}
