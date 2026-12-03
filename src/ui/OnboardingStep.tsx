import { useState, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { vi } from '../constants/vi';
import { sound } from '../sound/sound';

export interface Choice { value: string; label: string; icon: ReactNode }
interface Props {
  title: string;
  choices: Choice[];
  step: number; steps: number;
  onChoose: (v: string) => void;
  onBack?: () => void;
}

/** One question, big title, 2–4 choice cards; choosing advances with a 220 ms slide-left. */
export function OnboardingStep({ title, choices, step, steps, onChoose, onBack }: Props) {
  const [leaving, setLeaving] = useState(false);
  const pick = (v: string) => {
    if (leaving) return;
    sound.play('select');
    setLeaving(true);
    setTimeout(() => { setLeaving(false); onChoose(v); }, 220);
  };
  return (
    <section className={`ob${leaving ? ' ob-leave' : ''}`}>
      <header className="ob-top">
        {onBack ? <button type="button" className="icon-btn" aria-label={vi.common.back} onClick={onBack}><ArrowLeft size={20} strokeWidth={1.75} /></button> : <span className="icon-btn" />}
        <div className="dots" role="img" aria-label={`${step}/${steps}`}>{Array.from({ length: steps }, (_, i) => <i key={i} className={i < step ? 'on' : ''} />)}</div>
        <span className="icon-btn" />
      </header>
      <h1 className="ob-title">{title}</h1>
      <div className="ob-cards">
        {choices.map((c) => (
          <button key={c.value} type="button" className="ob-card" onClick={() => pick(c.value)}>{c.icon}<span>{c.label}</span></button>
        ))}
      </div>
    </section>
  );
}
