// Officer / student path: code field → join() (P06). Offline shows vi.errors.network.
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Field } from '../../ui';
import { join, normalizeCode, type JoinKind } from './join';

interface Props { kind: JoinKind; onBack: () => void; onJoined: (classId?: string) => void }

export function CodeStep({ kind, onBack, onJoined }: Props) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const officer = kind === 'officer';
  const submit = async () => {
    setBusy(true); setErr('');
    const r = await join(kind, code, name.trim());
    setBusy(false);
    if (r.ok) onJoined(r.classId); else setErr(r.error ?? vi.errors.generic);
  };
  return (
    <section className="ob">
      <header className="ob-top"><button type="button" className="icon-btn" aria-label={vi.common.back} onClick={onBack}><ArrowLeft size={20} strokeWidth={1.75} /></button></header>
      <h1 className="ob-title">{officer ? vi.onboarding.codeTitleOfficer : vi.onboarding.codeTitleStudent}</h1>
      <Field label={officer ? vi.onboarding.codeTitleOfficer : vi.onboarding.codeTitleStudent} value={code} placeholder={vi.onboarding.codePh} autoCapitalize="characters" autoComplete="off" inputMode="text"
        onChange={(e) => setCode(normalizeCode(e.target.value))} />
      {officer && <Field label={vi.onboarding.yourName} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />}
      {err && <p className="err" role="alert">{err}</p>}
      <Button variant="primary" size="footer" block disabled={busy || code.length < 6 || (officer && !name.trim())} sound="select" onClick={() => void submit()}>{officer ? vi.onboarding.join : vi.onboarding.activate}</Button>
    </section>
  );
}
