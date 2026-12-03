// Tổ trưởng variant of card 3: only their tổ, finger taps "Xong tổ 2", the button turns into "Tổ 2 xong lúc 07:20".
import { useRef } from 'react';
import { SeatMap } from '../../checkin/SeatMap';
import { SessionFooter } from '../../checkin/SessionFooter';
import type { GroupDone, Session } from '../../../types/attendance';
import { DATE, NO_FLAGS, Phone, SETTINGS, SHORT, STUDENTS, Screen, mark, marksOf, tapOn, useScript, type DemoCtx } from './kit';

const MINE = STUDENTS.filter((s) => s.group === 2);
const MARKS = marksOf(mark(MINE[3]!.id, 'late_unex', '07:12'));
const SESSION: Session = { id: 'guide', classId: 'guide', date: DATE, slot: 'S', mode: 'tap', status: 'open', hlc: '' };
const DONE: GroupDone = { sessionId: 'guide', group: 2, classId: 'guide', done: true, by: 'guide', at: new Date(2026, 11, 3, 7, 20).getTime(), hlc: '' };
export const LENGTH = 3800;
const noop = () => {};

export function GroupDoneDemo({ ctx }: { ctx: DemoCtx }) {
  const root = useRef<HTMLDivElement>(null);
  const ph = useScript(ctx, root, 1, (go, q) => ({
    length: LENGTH,
    steps: tapOn(ctx.ptr, q, 500, '.ck-foot .btn-primary', () => go(1)),
  }));
  const foot = <SessionFooter role="group" myGroup={2} myDone={ph >= 1 ? DONE : undefined} groupMode={false} session={SESSION} arranging={false} onClose={noop} onReopen={noop} onCopy={noop} onGroupDone={noop} onArrangeDone={noop} />;
  return (
    <Phone screenRef={root}>
      <Screen present={MINE.length} total={MINE.length} foot={foot}>
        <SeatMap students={MINE} settings={SETTINGS} marks={MARKS} short={SHORT} flags={NO_FLAGS} compact onSeat={noop} />
      </Screen>
    </Phone>
  );
}
