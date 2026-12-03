// Settings → "Lớp": per class, which buổi is the main one (bugs-1.0 #3) and removal from this device (#10).
import { useState } from 'react';
import { vi } from '../../constants/vi';
import { Button, Segmented, Sheet } from '../../ui';
import { db } from '../../db/schema';
import { removeClassFromDevice, updateClassSettings } from '../../db/actions';
import { useLive } from '../home/useClasses';
import type { LocalClass } from '../../types/attendance';

export function ClassSection() {
  const classes = useLive(() => db.classes.orderBy('id').toArray());
  const [target, setTarget] = useState<LocalClass>();
  if (!classes?.length) return null;
  const slots = (['S', 'C'] as const).map((v) => ({ value: v, label: vi.session.slot[v] }));
  return (
    <>
      <h2 className="h2">{vi.settings.sectionClass}</h2>
      <div className="list">
        {classes.map((c) => (
          <div key={c.id} className="row cs-row">
            <span className="row-t"><span className="cname">{c.name}</span>{c.myRole === 'owner' && <span className="row-s">{vi.settings.mainSlotHint}</span>}</span>
            {c.myRole === 'owner' && <Segmented label={`${vi.settings.mainSlot} ${c.name}`} value={c.settings.mainSlot} options={slots} onChange={(v) => void updateClassSettings(c.id, { mainSlot: v })} />}
            <Button onClick={() => setTarget(c)}>{vi.settings.removeFromDevice}</Button>
          </div>
        ))}
      </div>
      <Sheet open={!!target} onClose={() => setTarget(undefined)} title={target ? vi.settings.removeFromDeviceConfirm(target.name) : ''}>
        <Button variant="primary" size="sheet" block onClick={() => { if (target) void removeClassFromDevice(target.id); setTarget(undefined); }}>{vi.settings.removeFromDevice}</Button>
        <Button size="sheet" block onClick={() => setTarget(undefined)}>{vi.common.cancel}</Button>
      </Sheet>
    </>
  );
}
