// Product spec §5.2: one question per screen. Owner path is fully local.
import { useState } from 'react';
import { useLocation } from 'wouter';
import { UserRound, Users, GraduationCap, Hand, ClipboardList, ScanLine, LayoutGrid, Rows3, School, Library } from 'lucide-react';
import { vi } from '../../constants/vi';
import { OnboardingStep } from '../../ui';
import type { Level, Mode, View } from '../../types/attendance';
import { setMeta } from '../../db/schema';
import { createClass, type NewStudent } from '../../db/actions';
import { HAS_API as ONLINE, } from '../../sync/api';
import { shareClass } from '../../sync/share';
import type { JoinKind } from './join';
import { sampleStudents, SAMPLE_CLASS } from './sample';
import { ClassSetup } from './ClassSetup';
import { CodeStep } from './CodeStep';
import './onboarding.css';

const ic = (I: typeof Hand) => <I size={24} strokeWidth={1.75} aria-hidden="true" />;
const HAS_API = !!import.meta.env.VITE_API_BASE;
type Step = 'who' | 'code' | 'many' | 'mode' | 'view' | 'level' | 'setup';

export function Onboarding({ hasClasses }: { hasClasses: boolean }) {
  const [, nav] = useLocation();
  // Without a server there is nothing to join: start as owner. Adding another class skips the "how many" question.
  const first: Step = HAS_API && !hasClasses ? 'who' : hasClasses ? 'mode' : 'many';
  const [step, setStep] = useState<Step>(first);
  const [kind, setKind] = useState<JoinKind>('officer');
  const [mode, setMode] = useState<Mode>('tap');
  const [view, setView] = useState<View>('map');
  const [level, setLevel] = useState<Level>('thcs_thpt');
  const order: Step[] = [...(first === 'who' ? ['who' as const] : []), ...(hasClasses ? [] : ['many' as const]), 'mode', 'view', 'level', 'setup'];
  const n = order.length, at = order.indexOf(step) + 1;
  const back = (to: Step | undefined) => (order.indexOf(step) > 0 ? () => setStep(to ?? order[order.indexOf(step) - 1]!) : hasClasses ? () => nav('/') : undefined);

  const make = async (name: string, students: NewStudent[], groups: number, sample = false) => {
    const cls = await createClass(name, { mode, view, level, groups }, students, sample);
    if (ONLINE && !sample) void shareClass(cls.id); // in the background; the recovery code pops up when it lands
    nav(`/c/${cls.id}`, { replace: true });
  };

  if (step === 'code') return <main className="page"><CodeStep kind={kind} onBack={() => setStep('who')} onJoined={(id) => nav(id ? `/c/${id}` : '/', { replace: true })} /></main>;
  if (step === 'setup') {
    return <main className="page"><ClassSetup onBack={() => setStep('level')} onFinish={(name, st, g) => void make(name, st, g)} onSample={() => void make(SAMPLE_CLASS, sampleStudents(), 4, true)} /></main>;
  }
  const common = { step: at, steps: n, onBack: back(undefined) };
  return (
    <main className="page">
      {step === 'who' && <OnboardingStep key="who" title={vi.onboarding.whoTitle} {...common} choices={[
        { value: 'owner', label: vi.onboarding.who.owner, icon: ic(UserRound) },
        { value: 'officer', label: vi.onboarding.who.officer, icon: ic(Users) },
        { value: 'student', label: vi.onboarding.who.student, icon: ic(GraduationCap) },
      ]} onChoose={(v) => { if (v === 'owner') setStep(hasClasses ? 'mode' : 'many'); else { setKind(v as JoinKind); setStep('code'); } }} />}
      {step === 'many' && <OnboardingStep key="many" title={vi.onboarding.howManyTitle} {...common} choices={[
        { value: 'one', label: vi.onboarding.howMany.one, icon: ic(School) },
        { value: 'many', label: vi.onboarding.howMany.many, icon: ic(Library) },
      ]} onChoose={(v) => { void setMeta('multiClass', v === 'many'); setStep('mode'); }} />}
      {step === 'mode' && <OnboardingStep key="mode" title={vi.onboarding.modeTitle} {...common} choices={[
        { value: 'tap', label: vi.onboarding.mode.tap, icon: ic(Hand) },
        { value: 'group', label: vi.onboarding.mode.group, icon: ic(ClipboardList) },
        { value: 'scan', label: vi.onboarding.mode.scan, icon: ic(ScanLine) },
      ]} onChoose={(v) => { setMode(v as Mode); setStep('view'); }} />}
      {step === 'view' && <OnboardingStep key="view" title={vi.onboarding.viewTitle} {...common} choices={[
        { value: 'map', label: vi.onboarding.view.map, icon: ic(LayoutGrid) },
        { value: 'list', label: vi.onboarding.view.list, icon: ic(Rows3) },
      ]} onChoose={(v) => { setView(v as View); setStep('level'); }} />}
      {step === 'level' && <OnboardingStep key="level" title={vi.onboarding.levelTitle} {...common} choices={[
        { value: 'tieu_hoc', label: vi.onboarding.level.tieu_hoc, icon: ic(School) },
        { value: 'thcs_thpt', label: vi.onboarding.level.thcs_thpt, icon: ic(GraduationCap) },
        { value: 'khac', label: vi.onboarding.level.khac, icon: ic(Library) },
      ]} onChoose={(v) => { setLevel(v as Level); setStep('setup'); }} />}
    </main>
  );
}
