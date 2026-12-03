// Step 6: class name → tổ count → names per tổ → tags → Hoàn tất.
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Field, Segmented, useToast } from '../../ui';
import { parseRosterFile } from '../../lib/roster-parse';
import { GroupEditor } from './GroupEditor';
import { PasteSheet } from './PasteSheet';
import { addNames, emptyDraft, setGroups, toStudents, type Draft } from './draft';

interface Props { onBack: () => void; onFinish: (name: string, students: ReturnType<typeof toStudents>, groups: number) => void; onSample: () => void }

export function ClassSetup({ onBack, onFinish, onSample }: Props) {
  const [d, setD] = useState<Draft>(emptyDraft);
  const [g, setG] = useState(1);
  const [paste, setPaste] = useState(false);
  const [preset, setPreset] = useState<string[]>();
  const toast = useToast();
  const groupOpts = [2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: String(n) }));
  const tabs = Array.from({ length: d.groups }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
  const total = toStudents(d).length;

  const onFile = async (f: File) => {
    try { const names = await parseRosterFile(f); setPreset(names); setPaste(true); }
    catch (e) { toast.show(e instanceof Error && e.message === 'too-big' ? vi.errors.tooBig : vi.errors.fileRead); }
  };
  const finish = () => {
    if (!d.name.trim()) { toast.show(vi.onboarding.needName); return; }
    if (!total) { toast.show(vi.onboarding.needStudents); return; }
    onFinish(d.name, toStudents(d), d.groups);
  };

  return (
    <section className="ob setup">
      <header className="ob-top">
        <button type="button" className="icon-btn" aria-label={vi.common.back} onClick={onBack}><ArrowLeft size={20} strokeWidth={1.75} /></button>
        <button type="button" className="btn btn-ghost" onClick={onSample}>{vi.onboarding.useSample}</button>
      </header>
      <h1 className="ob-title">{vi.onboarding.classTitle}</h1>
      <Field label={vi.onboarding.className} value={d.name} placeholder={vi.onboarding.classNamePh} maxLength={40} onChange={(e) => setD({ ...d, name: e.target.value })} />
      <div className="field">
        <span className="lbl">{vi.onboarding.groups}</span>
        <Segmented label={vi.onboarding.groups} value={String(d.groups)} options={groupOpts} onChange={(v) => { setD(setGroups(d, Number(v))); setG((x) => Math.min(x, Number(v))); }} />
      </div>
      <Segmented label={vi.onboarding.groupN(g)} value={String(g)} options={tabs.map((t) => ({ ...t, label: vi.onboarding.groupN(Number(t.value)) }))} onChange={(v) => setG(Number(v))} />
      <GroupEditor draft={d} group={g} onChange={setD} onPaste={() => { setPreset(undefined); setPaste(true); }} onFile={(f) => void onFile(f)} />
      <PasteSheet open={paste} preset={preset} onClose={() => setPaste(false)} onAdd={(names) => setD(addNames(d, g, names))} />
      <footer className="foot">
        <span className="num foot-n">{vi.onboarding.studentCount(total)}</span>
        <Button variant="primary" size="footer" sound="commit" onClick={finish}>{vi.onboarding.finish}</Button>
      </footer>
    </section>
  );
}
