import { useEffect, useState } from 'react';
import { vi } from '../../constants/vi';
import { Button, Field, Segmented, Sheet } from '../../ui';
import { addStudent, archiveStudent, updateStudent } from '../../db/actions';
import { NAME_MAX } from '../../lib/text';
import type { Student } from '../../types/attendance';

type Tag = 'none' | 'to_truong' | 'lop_truong';
interface Props { classId: string; groups: number; student: Student | 'new' | null; onClose: () => void; onArchived: (s: Student) => void }

export function StudentSheet({ classId, groups, student, onClose, onArchived }: Props) {
  const isNew = student === 'new';
  const cur = student && !isNew ? student : null;
  const [name, setName] = useState('');
  const [group, setGroup] = useState(1);
  const [tag, setTag] = useState<Tag>('none');
  useEffect(() => {
    if (student === null) return;
    setName(cur?.name ?? ''); setGroup(cur?.group ?? 1); setTag(cur?.roleTag ?? 'none');
  }, [student, cur]);

  const save = async () => {
    if (!name.trim()) return;
    if (isNew) await addStudent(classId, name, group);
    else if (cur) await updateStudent(cur.id, { name, group, roleTag: tag === 'none' ? undefined : tag });
    onClose();
  };
  const tags: { value: Tag; label: string }[] = [
    { value: 'none', label: vi.roster.roleNone }, { value: 'to_truong', label: vi.onboarding.tagGroupLeader }, { value: 'lop_truong', label: vi.onboarding.tagClassLeader },
  ];
  return (
    <Sheet open={student !== null} onClose={onClose} title={isNew ? vi.roster.add : vi.common.edit}>
      <Field label={vi.roster.name} value={name} placeholder={vi.roster.namePh} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void save(); }} />
      <div className="field"><span className="lbl">{vi.roster.group}</span>
        <Segmented label={vi.roster.group} value={String(group)} options={Array.from({ length: groups }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} onChange={(v) => setGroup(Number(v))} /></div>
      {!isNew && <div className="field"><span className="lbl">{vi.roster.role}</span><Segmented label={vi.roster.role} value={tag} options={tags} onChange={setTag} /></div>}
      <Button variant="primary" size="sheet" block disabled={!name.trim()} sound="select" onClick={() => void save()}>{vi.common.save}</Button>
      {cur && <Button size="sheet" block onClick={() => { void archiveStudent(cur.id); onArchived(cur); onClose(); }}>{vi.roster.archive}</Button>}
    </Sheet>
  );
}
