// Day header menu: "Báo cáo tuần", "Nghỉ cả lớp ngày này" (asks first).
import { useState } from 'react';
import { CalendarOff, CalendarRange } from 'lucide-react';
import { Button, Sheet } from '../../ui';
import { vi } from '../../constants/vi';

interface Props { open: boolean; when: string; canHoliday: boolean; onClose: () => void; onWeek: () => void; onHoliday: () => void }
const I = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;

export function DayMenu({ open, when, canHoliday, onClose, onWeek, onHoliday }: Props) {
  const [ask, setAsk] = useState(false);
  const close = () => { setAsk(false); onClose(); };
  return (
    <Sheet open={open} onClose={close} title={ask ? vi.session.holidayConfirmTitle(when) : vi.session.dayMenuTitle(when)}>
      {ask ? (
        <>
          <p className="rg-info">{vi.session.holidayConfirmText}</p>
          <Button variant="primary" size="sheet" block sound="commit" onClick={() => { setAsk(false); onHoliday(); }}>{vi.session.setHoliday}</Button>
          <Button variant="secondary" size="sheet" block onClick={() => setAsk(false)}>{vi.common.back}</Button>
        </>
      ) : (
        <div className="dm-list">
          <button type="button" onClick={onWeek}><CalendarRange {...I} /> {vi.session.weekReport}</button>
          {canHoliday && <button type="button" onClick={() => setAsk(true)}><CalendarOff {...I} /> {vi.session.setHoliday}</button>}
        </div>
      )}
    </Sheet>
  );
}
