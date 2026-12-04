// Card "Cả lớp đã có mặt": finger taps a row → sheet → "Không phép" under Nghỉ học → row red "Nghỉ K", 24 → 23.
import { useRef } from 'react';
import { NameList } from '../../checkin/NameList';
import { MarkSheet } from '../../checkin/MarkSheet';
import { NO_FLAGS, Phone, STUDENTS, Screen, mark, marksOf, presentCount, tapOn, useScript, type DemoCtx } from './kit';

const WHO = STUDENTS[4]!;
export const LENGTH = 4200;
const noop = () => {};

export function MarkDemo({ ctx }: { ctx: DemoCtx }) {
  const root = useRef<HTMLDivElement>(null);
  const ph = useScript(ctx, root, 2, (go, q) => ({
    length: LENGTH,
    steps: [
      ...tapOn(ctx.ptr, q, 300, `.nl-row[data-sid="${WHO.id}"]`, () => go(1)),
      ...tapOn(ctx.ptr, q, 1500, '.mk-b.b-unex', () => go(2)),
    ],
  }));
  const marks = ph >= 2 ? marksOf(mark(WHO.id, 'abs_unex')) : marksOf();
  return (
    <Phone screenRef={root}>
      <Screen present={presentCount(marks)}>
        <NameList students={STUDENTS} marks={marks} flags={NO_FLAGS} pop={ph >= 2 ? { id: WHO.id, n: 1 } : undefined} onRow={noop} />
      </Screen>
      <MarkSheet student={ph === 1 ? WHO : undefined} onPick={noop} onClose={ctx.exit} />
    </Phone>
  );
}
