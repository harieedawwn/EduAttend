// "/" → no class: onboarding; one class: straight into its session; many: class cards.
import { Link, Redirect } from 'wouter';
import { Settings, Plus, ChevronRight, KeyRound } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Onboarding } from '../onboarding/Onboarding';
import { useClasses, useLive } from './useClasses';
import { db, getMeta } from '../../db/schema';
import { HAS_API } from '../../sync/api';
import { localDate } from '../../db/ids';
import { countedSessions, isHalfDay } from '../../lib/mainSession';
import { isAbsent } from '../../types/attendance';

/** Today's line (bugs-1.0 #16): the counted buổi (see lib/mainSession), scan mode counts only explicit present/late. */
async function todayLine(classId: string, total: number) {
  const cls = await db.classes.get(classId);
  const today = await db.sessions.where('[classId+date]').equals([classId, localDate()]).toArray();
  const main = cls?.settings.mainSlot ?? 'S';
  const half = today.filter(isHalfDay);
  const sess = countedSessions(today, main)[0] ?? half.find((s) => s.slot === main) ?? half[0] ?? today[0];
  if (!sess) return vi.session.notTaken;
  const marks = await db.marks.where('sessionId').equals(sess.id).toArray();
  const here = sess.mode === 'scan' ? marks.filter((m) => !isAbsent(m.status)).length : total - marks.filter((m) => isAbsent(m.status)).length;
  const at = sess.closedAt ? new Date(sess.closedAt) : undefined;
  const hhmm = at ? `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}` : undefined;
  return vi.session.homeCard(here, total, hhmm);
}

function ClassCard({ id, name, total }: { id: string; name: string; total: number }) {
  const line = useLive(() => todayLine(id, total), [id, total]);
  return (
    <Link href={`/c/${id}`} className="row card-row">
      <span className="row-t"><strong className="cname">{name}</strong><span className="row-s num">{line ?? vi.common.loading}</span></span>
      <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
    </Link>
  );
}

export function Home() {
  const classes = useClasses();
  const counts = useLive(async () => Object.fromEntries(await Promise.all((await db.classes.toArray()).map(async (c) => [c.id, await db.students.where('classId').equals(c.id).filter((s) => !s.archived).count()]))), []);
  const multi = useLive(() => getMeta('multiClass', false), []);
  if (!classes || !counts || multi === undefined) return <main className="page" aria-busy="true" />;
  if (!classes.length) return <Onboarding hasClasses={false} />;
  if (classes.length === 1 && !multi) return <Redirect to={`/c/${classes[0]!.id}`} replace />;
  return (
    <main className="page">
      <header className="top">
        <h1 className="grow">{vi.session.classes}</h1>
        <Link href="/settings" className="icon-btn" aria-label={vi.settings.title}><Settings size={20} strokeWidth={1.75} /></Link>
      </header>
      <div className="list">
        {classes.map((c) => <ClassCard key={c.id} id={c.id} name={c.name} total={counts[c.id] ?? 0} />)}
      </div>
      {HAS_API && <Link href="/join" className="row"><span className="row-t">{vi.session.joinByCode}</span><KeyRound size={20} strokeWidth={1.75} aria-hidden="true" /></Link>}
      <Link href="/new" className="btn btn-primary btn-footer btn-block add-class"><Plus size={20} strokeWidth={1.75} aria-hidden="true" />{vi.session.addClass}</Link>
    </main>
  );
}
