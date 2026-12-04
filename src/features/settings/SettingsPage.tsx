import { Link } from 'wouter';
import { ArrowLeft, CirclePlay } from 'lucide-react';
import { db } from '../../db/schema';
import { openGuide } from '../guide/store';
import { vi } from '../../constants/vi';
import { usePrefs } from '../../app/prefs';
import { Switch } from '../../ui';
import { LookSection } from './LookSection';
import './settings.css';
import { ClassSection } from './ClassSection';
import { AppSection } from './AppSection';
import { DataSection } from './DataSection';
import { SyncSection } from '../people/SyncSection';

/** Reopen the guide for this device's main role: teacher if any class is ours, else the first class's role. */
async function showGuide() {
  const roles = (await db.classes.toArray()).map((c) => c.myRole);
  openGuide(roles.includes('owner') ? 'owner' : roles[0] ?? 'owner', 'settings');
}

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
        <button type="button" className="row" onClick={() => void showGuide()}><span className="row-t">{vi.settings.guide}</span><CirclePlay size={20} strokeWidth={1.75} aria-hidden="true" /></button>
      </div>
      <LookSection />
      <ClassSection />
      <SyncSection />
      <DataSection />
      <AppSection />
    </main>
  );
}
