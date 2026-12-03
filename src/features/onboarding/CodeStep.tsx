// Officer / student / recovery path: code field → join() → class on this device. Offline shows vi.errors.network.
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Field } from '../../ui';
import { CODE_LEN, formatCode, join, normalizeCode, type JoinKind } from './join';

interface Props { kind: JoinKind; onBack: () => void; onJoined: (classId?: string) => void }

export function CodeStep({ kind: first, onBack, onJoined }: Props) {
  const [kind, setKind] = useState<JoinKind>(first);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const officer = kind === 'officer';
  const recover = kind === 'recover';
  const title = recover ? vi.onboarding.recoverTitle : officer ? vi.onboarding.codeTitleOfficer : vi.onboarding.codeTitleStudent;
  const submit = async () => {
    setBusy(true); setErr('');
    const r = await join(kind, code, name.trim());
    setBusy(false);
    if (r.ok) onJoined(r.classId); else setErr(r.error ?? vi.errors.generic);
  };
  return (
    <section className="ob">
      <header className="ob-top"><button type="button" className="icon-btn" aria-label={vi.common.back} onClick={onBack}><ArrowLeft size={20} strokeWidth={1.75} /></button></header>
      <h1 className="ob-title">{title}</h1>
      <Field label={title} value={formatCode(code)} placeholder={recover ? vi.onboarding.recoverPh : vi.onboarding.codePh} autoCapitalize="characters" autoComplete="off" inputMode="text"
        onChange={(e) => { setCode(normalizeCode(e.target.value)); setErr(''); }} />
      {officer && <Field label={vi.onboarding.yourName} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />}
      {err && <p className="err" role="alert">{err}</p>}
      <Button variant="primary" size="footer" block disabled={busy || code.length < CODE_LEN[kind] || (officer && !name.trim())} sound="select" onClick={() => void submit()}>
        {recover ? vi.onboarding.recoverDo : officer ? vi.onboarding.join : vi.onboarding.activate}
      </Button>
      {kind !== 'student' && <Button variant="ghost" onClick={() => { setKind(recover ? 'officer' : 'recover'); setCode(''); setErr(''); }}>{recover ? vi.onboarding.codeTitleOfficer : vi.onboarding.recover}</Button>}
    </section>
  );
}
