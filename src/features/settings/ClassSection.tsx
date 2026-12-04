// Settings → "Lớp": per class, which buổi is the main one (bugs-1.0 #3) and removal from this device (#10).
import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { ChevronRight } from 'lucide-react';
import { HAS_API } from '../../sync/api';
import { vi } from '../../constants/vi';
import { Button, Field, Segmented, Sheet } from '../../ui';
import { getExportFont, getSchool, setExportFont, setSchool, type ExportFont, type SchoolHeader } from '../../db/appSettings';
import { db } from '../../db/schema';
import { removeClassFromDevice, updateClassSettings } from '../../db/actions';
import { useLive } from '../home/useClasses';
import type { LocalClass } from '../../types/attendance';

/** Header printed on exports (spec v2 §6): saved on blur, kept on this device only. */
function SchoolFields() {
  const [school, setLocal] = useState<SchoolHeader>();
  const [font, setFont] = useState<ExportFont>('Times New Roman');
  useEffect(() => { void getSchool().then(setLocal); void getExportFont().then(setFont); }, []);
  if (!school) return null;
  const S = vi.exportV2.school;
  const field = (k: keyof SchoolHeader, label: string) => (
    <Field label={label} value={school[k] ?? ''} maxLength={80} autoComplete="off" onChange={(e) => setLocal({ ...school, [k]: e.target.value })} onBlur={() => void setSchool({ ...school, donViChuQuan: school.donViChuQuan.trim(), tenTruong: school.tenTruong.trim() })} />
  );
  return (
    <>
      <h2 className="h2">{S.title}</h2>
      <div className="list cs-school">
        {field('donViChuQuan', S.donVi)}
        {field('tenTruong', S.ten)}
        {field('hieuTruong', S.hieuTruong)}
        {field('diaDanh', S.diaDanh)}
        <div className="row"><span className="row-t">{S.font}</span>
          <Segmented label={S.font} value={font} options={[{ value: 'Times New Roman', label: 'Times New Roman' }, { value: 'Arial', label: 'Arial' }]} onChange={(v) => { setFont(v); void setExportFont(v); }} />
        </div>
      </div>
    </>
  );
}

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
      <SchoolFields />
      {HAS_API && <div className="list"><Link href="/join" className="row"><span className="row-t">{vi.session.joinByCode}</span><ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" /></Link></div>}
      <Sheet open={!!target} onClose={() => setTarget(undefined)} title={target ? vi.settings.removeFromDeviceConfirm(target.name) : ''}>
        <Button variant="primary" size="sheet" block onClick={() => { if (target) void removeClassFromDevice(target.id); setTarget(undefined); }}>{vi.settings.removeFromDevice}</Button>
        <Button size="sheet" block onClick={() => setTarget(undefined)}>{vi.common.cancel}</Button>
      </Sheet>
    </>
  );
}
