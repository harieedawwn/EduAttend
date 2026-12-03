// Card "Mất mạng vẫn chấm được": "Chờ có mạng" appears, a late mark is added as usual, then the pill goes away.
import { useRef } from 'react';
import { SeatMap } from '../../checkin/SeatMap';
import { MarkSheet } from '../../checkin/MarkSheet';
import { NO_FLAGS, Phone, SETTINGS, SHORT, STUDENTS, Screen, mark, marksOf, presentCount, tapOn, useScript, type DemoCtx } from './kit';

const WHO = STUDENTS[9]!;
export const LENGTH = 4600;
const noop = () => {};

export function OfflineDemo({ ctx }: { ctx: DemoCtx }) {
  const root = useRef<HTMLDivElement>(null);
  const ph = useScript(ctx, root, 3, (go, q) => ({
    length: LENGTH,
    steps: [
      { at: 300, do: () => go(1) },
      ...tapOn(ctx.ptr, q, 800, `.seat[aria-label^="${WHO.name}"]`, () => go(2)),
      ...tapOn(ctx.ptr, q, 1800, '.mk-b.b-late', () => go(3)),
      { at: 3500, do: () => go(4) },
    ],
  }));
  const marks = ph >= 3 ? marksOf(mark(WHO.id, 'late_ex', '07:18')) : marksOf();
  return (
    <Phone screenRef={root}>
      <Screen present={presentCount(marks)} pill={ph >= 1 && ph <= 3}>
        <SeatMap students={STUDENTS} settings={SETTINGS} marks={marks} short={SHORT} flags={NO_FLAGS} pop={ph >= 3 ? { id: WHO.id, n: 1 } : undefined} onSeat={noop} />
      </Screen>
      <MarkSheet student={ph === 2 ? WHO : undefined} onPick={noop} onClose={ctx.exit} />
    </Phone>
  );
}
