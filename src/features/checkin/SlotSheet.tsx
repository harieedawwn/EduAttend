// Slot picker: Sáng / Chiều / Tiết 1–10.
import { Sheet } from '../../ui';
import { vi } from '../../constants/vi';
import { sound } from '../../sound/sound';
import type { Slot } from '../../types/attendance';

export const SLOTS: Slot[] = ['S', 'C', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'];
export const slotLabel = (s: Slot) => (s === 'S' || s === 'C' ? vi.session.slot[s] : vi.session.slot.T(Number(s.slice(1))));

export function SlotSheet({ open, value, onPick, onClose }: { open: boolean; value: Slot; onPick: (s: Slot) => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={vi.session.pickSlot}>
      <div className="slots">
        {SLOTS.map((s) => (
          <button key={s} type="button" className={`slot${s.startsWith('T') ? '' : ' slot-main'}`} aria-pressed={s === value} onClick={() => { if (s !== value) sound.play('toggle'); onPick(s); }}>{slotLabel(s)}</button>
        ))}
      </div>
    </Sheet>
  );
}
