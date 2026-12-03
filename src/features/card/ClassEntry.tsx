// /c/:id → the session for staff, the rotating card for a student's own device.
import { useRoute } from 'wouter';
import { db } from '../../db/schema';
import { SessionPage } from '../checkin/SessionPage';
import { useLive } from '../home/useClasses';
import { StudentCard } from './StudentCard';

export function ClassEntry() {
  const [, p] = useRoute('/c/:id');
  const id = p?.id ?? '';
  const role = useLive(async () => (await db.classes.get(id))?.myRole ?? null, [id]);
  if (role === undefined) return <main className="page" aria-busy="true" />;
  return role === 'student' ? <StudentCard classId={id} /> : <SessionPage />;
}
