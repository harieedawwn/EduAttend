// Học sinh (spec v2 §5, desktop): table with tổ change in place, add / edit, chuyển đi with a date,
// paste list, import Excel, "Đánh lại STT theo ABC". Writes only through db/actions.
import { useRef, useState } from 'react';
import { useRoute } from 'wouter';
import { ClipboardPaste, FileSpreadsheet, ListOrdered, Plus } from 'lucide-react';
import { vi } from '../../../constants/vi';
import { Button, Field, Sheet, useToast } from '../../../ui';
import { db } from '../../../db/schema';
import { localDate } from '../../../db/ids';
import { addStudent, archiveStudent, renumberByName, updateStudent } from '../../../db/actions';
import { parseRosterFile } from '../../../lib/roster-parse';
import { archivedOf } from '../../../lib/enrolment';
import { useLive } from '../../home/useClasses';
import { StudentSheet } from '../../roster/StudentSheet';
import { PasteSheet } from '../../onboarding/PasteSheet';
import type { Student } from '../../../types/attendance';
import './students.css';

const t = vi.desktop.students;
const dmy = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const tagText = (s: Student) => (s.roleTag === 'lop_truong' ? vi.onboarding.tagClassLeader : s.roleTag === 'to_truong' ? vi.onboarding.tagGroupLeader : '');

export function StudentsDesk() {
  const [, p] = useRoute('/c/:id/roster');
  const id = p?.id ?? '';
  const cls = useLive(() => db.classes.get(id), [id]);
  const all = useLive(() => db.students.where('classId').equals(id).sortBy('order'), [id]);
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [edit, setEdit] = useState<Student | 'new' | null>(null);
  const [paste, setPaste] = useState<string[] | null>(null);
  const [leave, setLeave] = useState<Student | null>(null);
  const [leaveOn, setLeaveOn] = useState(localDate());
  const [renumber, setRenumber] = useState(false);
  if (!cls || !all) return <main className="desk-page" aria-busy="true" />;
  const active = all.filter((s) => !s.archived);
  const left = all.filter((s) => s.archived);
  const groups = Array.from({ length: cls.settings.groups }, (_, i) => i + 1);

  const addNames = async (names: string[]) => {
    for (const n of names) await addStudent(id, n, 1);
    toast.show(t.added(names.length));
  };
  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      const names = await parseRosterFile(f);
      if (names.length) setPaste(names); else toast.show(t.importEmpty);
    } catch { toast.show(vi.errors.fileRead); }
    if (file.current) file.current.value = '';
  };

  return (
    <main className="desk-page sd-page">
      <header className="bk-bar">
        <h1 className="bk-title">{t.title}</h1>
        <span className="bk-detail num">{t.count(active.length)}</span>
        <span className="grow" />
        <Button onClick={() => setRenumber(true)}><ListOrdered size={18} strokeWidth={1.75} aria-hidden="true" /> {t.renumber}</Button>
        <Button onClick={() => setPaste([])}><ClipboardPaste size={18} strokeWidth={1.75} aria-hidden="true" /> {t.paste}</Button>
        <Button onClick={() => file.current?.click()}><FileSpreadsheet size={18} strokeWidth={1.75} aria-hidden="true" /> {t.importFile}</Button>
        <input ref={file} type="file" hidden accept=".xlsx,.csv,.txt" onChange={(e) => void onFile(e.target.files?.[0])} />
        <Button variant="primary" sound="select" onClick={() => setEdit('new')}><Plus size={18} strokeWidth={1.75} aria-hidden="true" /> {t.add}</Button>
      </header>
      <div className="list sd-wrap">
        <table className="rp-table sd-table">
          <thead><tr><th className="num">{vi.desktop.book.stt}</th><th className="rp-name">{vi.roster.name}</th><th>{vi.roster.group}</th><th>{vi.roster.role}</th><th /></tr></thead>
          <tbody>
            {active.map((s, k) => (
              <tr key={s.id}>
                <td className="num rp-0">{k + 1}</td>
                <td className="rp-name">{s.name}</td>
                <td>
                  <select className="input sd-group" value={s.group} aria-label={`${vi.roster.group}: ${s.name}`} onChange={(e) => void updateStudent(s.id, { group: Number(e.target.value) })}>
                    {groups.map((g) => <option key={g} value={g}>{t.group(g)}</option>)}
                  </select>
                </td>
                <td className="sd-tag">{tagText(s)}</td>
                <td className="sd-act">
                  <Button onClick={() => setEdit(s)}>{t.edit}</Button>
                  <Button variant="ghost" onClick={() => { setLeaveOn(localDate()); setLeave(s); }}>{t.leave}</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {left.length > 0 && (
        <section>
          <h2 className="h2">{t.leftList(left.length)}</h2>
          <div className="list">
            {left.map((s) => {
              const on = archivedOf(s);
              return (
                <div key={s.id} className="row"><span className="row-t">{s.name}{on && on !== '0000-00-00' && <span className="row-s num">{t.leftOn(dmy(on))}</span>}</span>
                  <Button onClick={() => void archiveStudent(s.id, false)}>{t.restore}</Button></div>
              );
            })}
          </div>
        </section>
      )}
      <StudentSheet classId={id} groups={cls.settings.groups} student={edit} onClose={() => setEdit(null)}
        onArchived={(s) => toast.show(vi.roster.removedToast(s.name), () => void archiveStudent(s.id, false))} />
      <PasteSheet open={paste !== null} preset={paste ?? undefined} onClose={() => setPaste(null)} onAdd={(names) => { setPaste(null); void addNames(names); }} />
      <Sheet open={leave !== null} onClose={() => setLeave(null)} title={leave ? t.leaveAsk(leave.name) : ''}>
        <Field label={t.leaveDate} type="date" value={leaveOn} max={localDate()} onChange={(e) => setLeaveOn(e.target.value)} />
        <Button variant="primary" size="sheet" block disabled={!leaveOn} onClick={() => {
          if (!leave) return;
          const s = leave;
          void archiveStudent(s.id, true, leaveOn);
          setLeave(null);
          toast.show(t.left(s.name), () => void archiveStudent(s.id, false));
        }}>{t.leaveOk}</Button>
      </Sheet>
      <Sheet open={renumber} onClose={() => setRenumber(false)} title={t.renumber}>
        <p className="pp-note">{t.renumberAsk}</p>
        <Button variant="primary" size="sheet" block onClick={() => { setRenumber(false); void renumberByName(id).then(() => toast.show(t.renumbered)); }}>{t.renumberOk}</Button>
        <Button size="sheet" block onClick={() => setRenumber(false)}>{t.cancel}</Button>
      </Sheet>
    </main>
  );
}
