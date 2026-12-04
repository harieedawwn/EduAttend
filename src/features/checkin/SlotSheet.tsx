// Slot picker. A teacher with one class (GVCN) sees Sáng / Chiều, Tiết 1–10 under "Thêm buổi";
// a teacher with several classes sees Tiết first (spec v2 §4.3).
import { useState } from 'react';
import { Sheet } from '../../ui';
import { vi } from '../../constants/vi';
import { sound } from '../../sound/sound';
import type { Slot } from '../../types/attendance';

export const HALF: Slot[] = ['S', 'C'];
export const PERIODS: Slot[] = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'];
export const SLOTS: Slot[] = [...HALF, ...PERIODS];
export const slotLabel = (s: Slot) => (s === 'S' || s === 'C' ? vi.session.slot[s] : vi.session.slot.T(Number(s.slice(1))));

interface Props { open: boolean; value: Slot; several?: boolean; onPick: (s: Slot) => void; onClose: () => void }

export function SlotSheet({ open, value, several, onPick, onClose }: Props) {
  const [more, setMore] = useState(false);
  const showPeriods = several || more || PERIODS.includes(value);
  const btn = (s: Slot) => (
    <button key={s} type="button" className={`slot${s.startsWith('T') ? '' : ' slot-main'}`} aria-pressed={s === value} onClick={() => { if (s !== value) sound.play('toggle'); onPick(s); }}>{slotLabel(s)}</button>
  );
  return (
    <Sheet open={open} onClose={onClose} title={vi.session.pickSlot}>
      <div className="slots">
        {several ? <>{PERIODS.map(btn)}{HALF.map(btn)}</> : <>{HALF.map(btn)}{showPeriods && PERIODS.map(btn)}</>}
      </div>
      {!showPeriods && <button type="button" className="mk-range" onClick={() => setMore(true)}>{vi.session.moreSlots}</button>}
    </Sheet>
  );
}
