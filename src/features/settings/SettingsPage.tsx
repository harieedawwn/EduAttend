import { Link } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import { vi } from '../../constants/vi';
import { usePrefs, type ThemePref } from '../../app/prefs';
import { Segmented, Switch } from '../../ui';
import { ClassSection } from './ClassSection';
import { AppSection } from './AppSection';
import { SyncSection } from '../people/SyncSection';

export function SettingsPage() {
  const { sound, vibrate, theme, set } = usePrefs();
  const themes = (['system', 'light', 'dark'] as ThemePref[]).map((v) => ({ value: v, label: vi.settings.themes[v] }));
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
      <h2 className="h2">{vi.settings.theme}</h2>
      <Segmented label={vi.settings.theme} value={theme} options={themes} onChange={(v) => void set({ theme: v })} />
      <ClassSection />
      <SyncSection />
      <AppSection />
    </main>
  );
}
