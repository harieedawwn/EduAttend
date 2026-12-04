// Shows the recovery code once, right after a class goes online. Closing it forgets the code (the server keeps only a hash).
import { vi } from '../../constants/vi';
import { Button, Sheet, useToast } from '../../ui';
import { useRecovery } from '../../sync/share';
import { formatCode } from '../onboarding/join';
import './people.css';

export function RecoveryHost() {
  const { code, className, clear } = useRecovery();
  const toast = useToast();
  const copy = async () => { try { await navigator.clipboard.writeText(code ?? ''); toast.show(vi.common.copied); } catch { /* selectable text is shown */ } };
  return (
    <Sheet open={!!code} onClose={clear} title={vi.people.recoveryTitle}>
      <p className="pp-note">{className}</p>
      <p className="pp-code num" aria-live="polite">{formatCode(code ?? '')}</p>
      <p className="pp-note">{vi.people.recoveryBody}</p>
      <p className="pp-warn" role="note">{vi.people.recoveryWarn}</p>
      <Button variant="primary" size="sheet" block onClick={() => void copy()}>{vi.common.copy}</Button>
      <Button size="sheet" block onClick={clear}>{vi.common.done}</Button>
    </Sheet>
  );
}
