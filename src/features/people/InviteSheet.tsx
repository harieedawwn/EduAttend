// Role picker → big code + QR + copy + expiry countdown (product.md §5.7).
import { useEffect, useMemo, useState } from 'react';
import { renderSVG } from 'uqr';
import { vi } from '../../constants/vi';
import { Button, Sheet, useToast } from '../../ui';
import { createInvite, type InviteRole } from '../../sync/share';
import { formatCode } from '../onboarding/join';
import './people.css';

interface Props { open: boolean; classId: string; groups: number; onClose: () => void }

export const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function InviteSheet({ open, classId, groups, onClose }: Props) {
  const toast = useToast();
  const [made, setMade] = useState<{ code: string; expiresAt: number }>();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!open) { setMade(undefined); setErr(''); } }, [open]);
  useEffect(() => {
    if (!made) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [made]);

  const roles = useMemo<{ label: string; role: InviteRole }[]>(() => [
    { label: vi.people.roleClass, role: { role: 'class' } },
    ...Array.from({ length: groups }, (_, i) => ({ label: vi.people.roleGroup(i + 1), role: { role: 'group', group: i + 1 } as InviteRole })),
    { label: vi.people.roleOwnerDevice, role: { role: 'owner' } },
  ], [groups]);

  const make = async (label: string, role: InviteRole) => {
    setBusy(true); setErr('');
    const r = await createInvite(classId, role, label);
    setBusy(false);
    if (r.ok && r.data) { setNow(Date.now()); setMade(r.data); } else setErr(r.error ?? vi.errors.generic);
  };
  const left = made ? made.expiresAt - now : 0;
  const qr = useMemo(() => (made ? renderSVG(made.code.replace(/-/g, ''), { border: 1 }) : ''), [made]);
  const copy = async () => { try { await navigator.clipboard.writeText(made?.code ?? ''); toast.show(vi.common.copied); } catch { /* code is selectable */ } };

  return (
    <Sheet open={open} onClose={onClose} title={made ? vi.people.inviteName : vi.people.pickRole}>
      {!made && (
        <div className="pp-roles">
          {roles.map((r) => <Button key={r.label} size="sheet" block disabled={busy} sound="select" onClick={() => void make(r.label, r.role)}>{r.label}</Button>)}
          {err && <p className="err" role="alert">{err}</p>}
        </div>
      )}
      {made && (
        <>
          <p className="pp-code num" aria-live="polite">{formatCode(made.code)}</p>
          <div className="pp-qr" role="img" aria-label={vi.people.codeAsQr} dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="pp-left num" role="timer">{left > 0 ? vi.people.codeLeft(mmss(left)) : vi.people.codeExpiredText}</p>
          {left > 0 ? <Button variant="primary" size="sheet" block onClick={() => void copy()}>{vi.common.copy}</Button>
            : <Button variant="primary" size="sheet" block onClick={() => setMade(undefined)}>{vi.people.newCode}</Button>}
          <Button size="sheet" block onClick={onClose}>{vi.common.done}</Button>
        </>
      )}
    </Sheet>
  );
}
