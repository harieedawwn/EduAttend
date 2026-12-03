// Placeholder until P05 (check-in). Shows the class and a link to the roster.
import { Link, useRoute } from 'wouter';
import { ArrowLeft, Settings, Users } from 'lucide-react';
import { vi } from '../../constants/vi';
import { db } from '../../db/schema';
import { useLive, useClasses } from './useClasses';

export function SessionPlaceholder() {
  const [, p] = useRoute('/c/:id');
  const id = p?.id ?? '';
  const cls = useLive(() => db.classes.get(id), [id]);
  const classes = useClasses();
  const total = useLive(() => db.students.where('classId').equals(id).filter((s) => !s.archived).count(), [id]);
  return (
    <main className="page">
      <header className="top">
        {(classes?.length ?? 0) > 1 && <Link href="/" className="icon-btn" aria-label={vi.common.back}><ArrowLeft size={20} strokeWidth={1.75} /></Link>}
        <h1 className="grow">{cls?.name ?? ''}</h1>
        <Link href="/settings" className="icon-btn" aria-label={vi.settings.title}><Settings size={20} strokeWidth={1.75} /></Link>
      </header>
      <p className="num sess-count">{vi.onboarding.studentCount(total ?? 0)}</p>
      <div className="empty">
        <p>{vi.session.sessionSoon}</p>
        <Link href={`/c/${id}/roster`} className="btn btn-secondary"><Users size={20} strokeWidth={1.75} aria-hidden="true" />{vi.session.openRoster}</Link>
      </div>
    </main>
  );
}
