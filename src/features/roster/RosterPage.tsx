// Roster: search, grouped by tổ, add / edit / archive / change tổ / role.
import { useState } from 'react';
import { Link, useRoute } from 'wouter';
import { ArrowLeft, Plus } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, useToast } from '../../ui';
import { db } from '../../db/schema';
import { archiveStudent } from '../../db/actions';
import { fold, shortName } from '../../lib/text';
import { useLive } from '../home/useClasses';
import type { Student } from '../../types/attendance';
import { StudentSheet } from './StudentSheet';
import './roster.css';

const tagText = (s: Student) => (s.roleTag === 'lop_truong' ? vi.onboarding.tagClassLeader : s.roleTag === 'to_truong' ? vi.onboarding.tagGroupLeader : '');

export function RosterPage() {
  const [, p] = useRoute('/c/:id/roster');
  const id = p?.id ?? '';
  const cls = useLive(() => db.classes.get(id), [id]);
  const all = useLive(() => db.students.where('classId').equals(id).sortBy('order'), [id]);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Student | 'new' | null>(null);
  const toast = useToast();
  if (!cls || !all) return <main className="page" aria-busy="true" />;
  const active = all.filter((s) => !s.archived);
  const archived = all.filter((s) => s.archived);
  const shown = q.trim() ? active.filter((s) => fold(s.name).includes(fold(q.trim()))) : active;
  const groups = Array.from({ length: cls.settings.groups }, (_, i) => i + 1);
  const names = active.map((s) => s.name);

  return (
    <main className="page roster">
      <header className="top">
        <Link href={`/c/${id}`} className="icon-btn" aria-label={vi.common.back}><ArrowLeft size={20} strokeWidth={1.75} /></Link>
        <h1 className="grow">{vi.roster.title}</h1>
        <span className="num r-total">{vi.onboarding.studentCount(active.length)}</span>
      </header>
      <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={vi.roster.searchPh} aria-label={vi.common.search} />
      {groups.map((g) => {
        const rows = shown.filter((s) => s.group === g);
        if (q.trim() && !rows.length) return null;
        return (
          <section key={g}>
            <h2 className="h2 r-h"><span>{vi.session.groupHeader(g)}</span><span className="num r-c">{rows.length}</span></h2>
            {rows.length ? (
              <div className="list">
                {rows.map((s) => (
                  <button key={s.id} type="button" className="row r-row" onClick={() => setEdit(s)}>
                    <span className="row-t"><span className="r-name">{s.name}</span><span className="row-s">{shortName(s.name, names)}</span></span>
                    {tagText(s) && <span className="r-tag">{tagText(s)}</span>}
                  </button>
                ))}
              </div>
            ) : <p className="r-empty">{vi.roster.emptyGroup}</p>}
          </section>
        );
      })}
      {q.trim() && !shown.length && <p className="r-empty">{vi.roster.nothing}</p>}
      {archived.length > 0 && (
        <section>
          <h2 className="h2">{vi.roster.archived(archived.length)}</h2>
          <div className="list">
            {archived.map((s) => (
              <div key={s.id} className="row"><span className="row-t">{s.name}</span>
                <Button size="md" onClick={() => void archiveStudent(s.id, false)}>{vi.roster.restore}</Button></div>
            ))}
          </div>
        </section>
      )}
      <footer className="foot"><Button variant="primary" size="footer" block sound="select" onClick={() => setEdit('new')}><Plus size={20} strokeWidth={1.75} aria-hidden="true" />{vi.roster.add}</Button></footer>
      <StudentSheet classId={id} groups={cls.settings.groups} student={edit} onClose={() => setEdit(null)}
        onArchived={(s) => toast.show(vi.roster.removedToast(s.name), () => void archiveStudent(s.id, false))} />
    </main>
  );
}
