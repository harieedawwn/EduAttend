// Card "Lỡ tay thì hoàn tác": a mark lands, the toast shows, finger taps Hoàn tác, the seat is back to normal.
import { useRef } from 'react';
import { Undo2 } from 'lucide-react';
import { vi } from '../../../constants/vi';
import { SeatMap } from '../../checkin/SeatMap';
import { NO_FLAGS, Phone, SETTINGS, SHORT, STUDENTS, Screen, mark, marksOf, presentCount, tapOn, useScript, type DemoCtx } from './kit';

const WHO = STUDENTS[13]!;
export const LENGTH = 4000;
const noop = () => {};

export function UndoDemo({ ctx }: { ctx: DemoCtx }) {
  const root = useRef<HTMLDivElement>(null);
  const ph = useScript(ctx, root, 1, (go, q) => ({
    length: LENGTH,
    steps: [
      { at: 500, do: () => go(1) },
      ...tapOn(ctx.ptr, q, 1300, '.toast-b', () => go(2)),
    ],
  }));
  const marks = ph === 1 ? marksOf(mark(WHO.id, 'abs_unex')) : marksOf();
  return (
    <Phone screenRef={root}>
      <Screen present={presentCount(marks)}>
        <SeatMap students={STUDENTS} settings={SETTINGS} marks={marks} short={SHORT} flags={NO_FLAGS} pop={ph === 1 ? { id: WHO.id, n: 1 } : undefined} onSeat={noop} />
      </Screen>
      <div className={`toast${ph === 1 ? ' show' : ''}`}>
        <span className="toast-t">{vi.guide.undo.toast(SHORT.get(WHO.id) ?? '')}</span>
        <button type="button" className="toast-b"><Undo2 size={20} strokeWidth={1.75} aria-hidden="true" />{vi.common.undo}</button>
      </div>
    </Phone>
  );
}
