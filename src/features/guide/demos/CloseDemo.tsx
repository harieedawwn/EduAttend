// Card "Chốt buổi, gửi báo cáo": finger taps Chốt buổi → the stamp lands → Sao chép báo cáo → a preview of the text.
import { useRef } from 'react';
import { vi } from '../../../constants/vi';
import { SeatMap } from '../../checkin/SeatMap';
import { SessionFooter } from '../../checkin/SessionFooter';
import { reportText } from '../../report/copyText';
import type { Session } from '../../../types/attendance';
import { DATE, NO_FLAGS, Phone, SETTINGS, SHORT, STUDENTS, Screen, mark, marksOf, presentCount, tapOn, useScript, type DemoCtx } from './kit';

const MARKS = marksOf(mark(STUDENTS[4]!.id, 'abs_unex'), { ...mark(STUDENTS[10]!.id, 'abs_ex'), reason: 'om' }, mark(STUDENTS[17]!.id, 'late_ex', '07:18'));
const TEXT = reportText(vi.guide.className, DATE, 'S', STUDENTS, [...MARKS.values()]);
const session = (closed: boolean): Session => ({ id: 'guide', classId: 'guide', date: DATE, slot: 'S', mode: 'tap', status: closed ? 'closed' : 'open', hlc: '' });
export const LENGTH = 4800;
const noop = () => {};

export function CloseDemo({ ctx }: { ctx: DemoCtx }) {
  const root = useRef<HTMLDivElement>(null);
  const ph = useScript(ctx, root, 2, (go, q) => ({
    length: LENGTH,
    steps: [
      ...tapOn(ctx.ptr, q, 300, '.ck-foot .btn-primary', () => go(1)),
      ...tapOn(ctx.ptr, q, 1700, '.ck-foot .btn-primary', () => go(2)),
    ],
  }));
  const foot = <SessionFooter role="owner" groupMode={false} session={session(ph >= 1)} arranging={false} onClose={noop} onReopen={noop} onCopy={noop} onGroupDone={noop} onArrangeDone={noop} />;
  return (
    <Phone screenRef={root}>
      <Screen present={presentCount(MARKS)} closedAt={ph >= 1 ? '07:20' : undefined} foot={foot}>
        <SeatMap students={STUDENTS} settings={SETTINGS} marks={MARKS} short={SHORT} flags={NO_FLAGS} onSeat={noop} />
      </Screen>
      <p className={`gd-bubble${ph >= 2 ? ' show' : ''}`}>{TEXT}</p>
    </Phone>
  );
}
