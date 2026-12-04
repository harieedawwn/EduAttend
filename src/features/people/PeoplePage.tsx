// Người phụ trách (product.md §5.7): who uses this class, invite with a role, revoke.
import { useEffect, useState } from 'react';
import { Link, useRoute } from 'wouter';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Sheet } from '../../ui';
import { db } from '../../db/schema';
import { useLive } from '../home/useClasses';
import { refreshMembers, revokeMember } from '../../sync/share';
import type { Member } from '../../types/attendance';
import { InviteSheet } from './InviteSheet';
import './people.css';

export const roleName = (m: Pick<Member, 'role' | 'group'>) =>
  m.role === 'class' ? vi.people.roleClass : m.role === 'group' ? vi.people.roleGroup(m.group ?? 0) : m.role === 'student' ? vi.people.studentRole : vi.people.ownerRole;

export function lastSeenText(at: number, now = Date.now()): string {
  const d = new Date(at);
  const same = new Date(now).toDateString() === d.toDateString();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return same ? hm : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${hm}`;
}

export function PeoplePage() {
  const [, p] = useRoute('/c/:id/people');
  const classId = p?.id ?? '';
  const cls = useLive(async () => (await db.classes.get(classId)) ?? null, [classId]);
  const members = useLive(async () => (await db.members.where('classId').equals(classId).toArray()).sort((a, b) => a.createdAt - b.createdAt), [classId]);
  const [invite, setInvite] = useState(false);
  const [target, setTarget] = useState<Member>();
  const [err, setErr] = useState('');
  useEffect(() => { void refreshMembers(classId); }, [classId]);

  const doRevoke = async () => {
    if (!target) return;
    const r = await revokeMember(classId, target.id);
    setErr(r.ok ? '' : r.error ?? vi.errors.generic);
    setTarget(undefined);
  };
  const live = (members ?? []).filter((m) => m.role !== 'student');
  return (
    <main className="page">
      <header className="top">
        <Link href={`/c/${classId}`} className="icon-btn" aria-label={vi.common.back}><ArrowLeft size={20} strokeWidth={1.75} /></Link>
        <h1 className="grow">{vi.people.title}</h1>
      </header>
      {cls && cls.myRole !== 'owner' && <p className="pp-note">{vi.errors.revoked}</p>}
      {cls?.lostAccess && <p className="pp-lost" role="alert">{vi.sync.lostAccess}</p>}
      {cls?.myRole === 'owner' && !cls.lostAccess && (
        <>
          <Button variant="primary" size="footer" block sound="select" onClick={() => setInvite(true)}><UserPlus size={20} strokeWidth={1.75} aria-hidden="true" />{vi.people.invite}</Button>
          <h2 className="h2">{vi.people.members}</h2>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="list">
            {live.map((m) => (
              <div key={m.id} className={`row${m.revokedAt ? ' pp-off' : ''}`}>
                <span className="row-t">
                  {m.name || roleName(m)}{m.id === cls.myMemberId && <span className="pp-me"> · {vi.people.you}</span>}
                  <span className="row-s">{roleName(m)} · {m.revokedAt ? vi.people.revoked : m.lastSeenAt ? vi.people.lastSeen(lastSeenText(m.lastSeenAt)) : vi.people.neverSeen}</span>
                </span>
                {!m.revokedAt && m.id !== cls.myMemberId && <Button onClick={() => setTarget(m)}>{vi.people.revoke}</Button>}
              </div>
            ))}
            {live.length <= 1 && <div className="row"><span className="row-t pp-note">{vi.people.noMembers}</span></div>}
          </div>
        </>
      )}
      <InviteSheet open={invite} classId={classId} groups={cls?.settings.groups ?? 4} onClose={() => setInvite(false)} />
      <Sheet open={!!target} onClose={() => setTarget(undefined)} title={target ? vi.people.revokeConfirm(target.name || roleName(target)) : ''}>
        <Button variant="primary" size="sheet" block onClick={() => void doRevoke()}>{vi.people.revoke}</Button>
        <Button size="sheet" block onClick={() => setTarget(undefined)}>{vi.common.cancel}</Button>
      </Sheet>
    </main>
  );
}
