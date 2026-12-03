import { Link } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import { vi } from '../../constants/vi';
import { usePrefs } from '../../app/prefs';
import { Switch } from '../../ui';
import { LookSection } from './LookSection';
import './settings.css';
import { ClassSection } from './ClassSection';
import { AppSection } from './AppSection';
import { SyncSection } from '../people/SyncSection';

export function SettingsPage() {
  const { sound, vibrate, set } = usePrefs();
  return (
    <main className="page">
      <header className="top">
        <Link href="/" className="icon-btn" aria-label={vi.common.back}><ArrowLeft size={20} strokeWidth={1.75} /></Link>
        <h1 className="grow">{vi.settings.title}</h1>
      </header>
      <div className="list">
        <div className="row"><span className="row-t">{vi.settings.sound}</span><Switch label={vi.settings.sound} checked={sound} onChange={(v) => void set({ sound: v })} /></div>
        <div className="row"><span className="row-t">{vi.settings.vibrate}</span><Switch label={vi.settings.vibrate} checked={vibrate} onChange={(v) => void set({ vibrate: v })} /></div>
      </div>
      <LookSection />
      <ClassSection />
      <SyncSection />
      <AppSection />
    </main>
  );
}
