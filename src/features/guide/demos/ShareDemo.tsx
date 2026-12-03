// Card "Giao cho lớp trưởng, tổ trưởng": invite sheet → finger picks "Quản lý cả lớp" → code 7K4M-9PQ2 appears;
// then a second, smaller phone (the lớp trưởng's) marks a seat and both counts change.
import { useMemo, useRef } from 'react';
import { renderSVG } from 'uqr';
import { vi } from '../../../constants/vi';
import { Button, Sheet } from '../../../ui';
import { SeatMap } from '../../checkin/SeatMap';
import { formatCode } from '../../onboarding/join';
import { NO_FLAGS, Phone, SETTINGS, SHORT, STUDENTS, Screen, mark, marksOf, presentCount, tapOn, useScript, type DemoCtx } from './kit';
import '../../people/people.css';

const WHO = STUDENTS[20]!;
const ROLES = [vi.people.roleClass, vi.people.roleGroup(1), vi.people.roleGroup(2), vi.people.roleGroup(3)];
export const LENGTH = 5000;
const noop = () => {};

export function ShareDemo({ ctx }: { ctx: DemoCtx }) {
  const root = useRef<HTMLDivElement>(null);
  const mini = useRef<HTMLDivElement>(null);
  const ph = useScript(ctx, root, 3, (go, q) => ({
    length: LENGTH,
    steps: [
      ...tapOn(ctx.ptr, q, 400, '.pp-roles .btn', () => go(1)),
      { at: 2300, do: () => go(2) },
      ...tapOn(ctx.ptr, (sel) => mini.current?.querySelector(sel) ?? null, 2700, `.seat[aria-label^="${WHO.name}"]`, () => go(3)),
    ],
  }));
  const qr = useMemo(() => renderSVG(vi.guide.inviteCode, { border: 1 }), []);
  const marks = ph >= 3 ? marksOf(mark(WHO.id, 'abs_ex')) : marksOf();
  const map = <SeatMap students={STUDENTS} settings={SETTINGS} marks={marks} short={SHORT} flags={NO_FLAGS} pop={ph >= 3 ? { id: WHO.id, n: 1 } : undefined} onSeat={noop} />;
  return (
    <>
      <Phone screenRef={root}>
        <Screen present={presentCount(marks)}>{map}</Screen>
        <Sheet open={ph <= 1} onClose={ctx.exit} title={ph ? vi.people.inviteName : vi.people.pickRole}>
          {ph === 0 && <div className="pp-roles">{ROLES.map((r) => <Button key={r} size="sheet" block>{r}</Button>)}</div>}
          {ph >= 1 && <>
            <p className="pp-code num">{formatCode(vi.guide.inviteCode)}</p>
            <div className="pp-qr" dangerouslySetInnerHTML={{ __html: qr }} />
          </>}
        </Sheet>
      </Phone>
      <div className={`gd-mini${ph >= 2 ? ' show' : ''}`}>
        <Phone screenRef={mini} small>
          <Screen present={presentCount(marks)}>{map}</Screen>
        </Phone>
      </div>
    </>
  );
}
