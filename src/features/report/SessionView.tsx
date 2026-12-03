// Read-only view of one closed session: the copy-to-Zalo text plus who was marked what.
import { Sheet } from '../../ui';
import { vi } from '../../constants/vi';
import type { Mark, Session, Student } from '../../types/attendance';
import { reportText } from './copyText';

interface Props { session?: Session; className: string; students: Student[]; marks: Mark[]; onClose: () => void }

export function SessionView({ session, className, students, marks, onClose }: Props) {
  const mine = session ? marks.filter((m) => m.sessionId === session.id) : [];
  return (
    <Sheet open={!!session} onClose={onClose} title={vi.report.readOnly}>
      {session && (
        <div className="rp-view">
          <pre className="rp-text">{reportText(className, session.date, session.slot, students, mine)}</pre>
        </div>
      )}
    </Sheet>
  );
}
