import { Link } from 'wouter';
import { Settings, Plus } from 'lucide-react';
import { vi } from '../constants/vi';
import { Button } from '../ui';

/** Placeholder until P04 (onboarding + class list). */
export function Home() {
  return (
    <main className="page">
      <header className="top">
        <h1 className="grow">{vi.app.name}</h1>
        <Link href="/settings" className="icon-btn" aria-label={vi.settings.title}><Settings size={20} strokeWidth={1.75} /></Link>
      </header>
      <div className="empty">
        <p>{vi.session.emptyNoClass}</p>
        <Button variant="primary" size="footer" sound="select"><Plus size={20} strokeWidth={1.75} aria-hidden="true" />{vi.session.createClass}</Button>
      </div>
    </main>
  );
}
