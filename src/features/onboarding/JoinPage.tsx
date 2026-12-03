// "Vào lớp bằng mã" (bugs-1.0 #10): the code step for a device that already has a class.
import { useState } from 'react';
import { useLocation } from 'wouter';
import { CodeStep } from './CodeStep';
import type { JoinKind } from './join';
import './onboarding.css';

export function JoinPage() {
  const [, nav] = useLocation();
  const [kind] = useState<JoinKind>('officer');
  return <main className="page"><CodeStep kind={kind} onBack={() => nav('/')} onJoined={(id) => nav(id ? `/c/${id}` : '/', { replace: true })} /></main>;
}
