// Desktop workspace (spec v2 §5): from 960 px wide, a fixed left menu (class picker on top) beside the page.
// Below 960 px, or outside a class, the children render alone: the phone UI is unchanged.
import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { BookOpen, CalendarCheck, ChartColumn, FileDown, Settings, UserCog, Users, type LucideIcon } from 'lucide-react';
import { vi } from '../../constants/vi';
import { useClasses } from '../home/useClasses';
import { useWide } from './useWide';
import './desk.css';

const LAST = 'ea-desk-class';
const n = vi.desktop.nav;
/** Fixed order (spec v2 §5); never reorder, new items go at the end. */
const ITEMS: { key: keyof typeof n; icon: LucideIcon; path: (id: string) => string; match: RegExp }[] = [
  { key: 'today', icon: CalendarCheck, path: (id) => `/c/${id}`, match: /^\/c\/[^/]+\/?$/ },
  { key: 'book', icon: BookOpen, path: (id) => `/c/${id}/book`, match: /\/book$/ },
  { key: 'stats', icon: ChartColumn, path: (id) => `/c/${id}/stats`, match: /\/stats$/ },
  { key: 'export', icon: FileDown, path: (id) => `/c/${id}/report`, match: /\/report$/ },
  { key: 'students', icon: Users, path: (id) => `/c/${id}/roster`, match: /\/(roster|students)$/ },
  { key: 'people', icon: UserCog, path: (id) => `/c/${id}/people`, match: /\/people$/ },
  { key: 'settings', icon: Settings, path: () => '/settings', match: /^\/settings/ },
];

const readLast = () => { try { return localStorage.getItem(LAST) ?? ''; } catch { return ''; } };

export function DeskShell({ children }: { children: ReactNode }) {
  const wide = useWide();
  const [loc, nav] = useLocation();
  const classes = useClasses();
  const inClass = /^\/c\/([^/]+)/.exec(loc)?.[1];
  const id = inClass ?? (loc.startsWith('/settings') ? readLast() : '');
  useEffect(() => { if (inClass) try { localStorage.setItem(LAST, inClass); } catch { /* private mode */ } }, [inClass]);
  if (!wide || !id || !classes?.some((c) => c.id === id)) return <>{children}</>;
  const rest = inClass ? loc.slice(`/c/${inClass}`.length) : '';

  return (
    <div className="desk">
      <nav className="desk-nav" aria-label={vi.desktop.menuLabel}>
        <select className="input desk-class" value={id} aria-label={vi.desktop.pickClass} onChange={(e) => nav(`/c/${e.target.value}${rest}`)}>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <ul>
          {ITEMS.map(({ key, icon: Icon, path, match }) => (
            <li key={key}>
              <Link href={path(id)} className="desk-item" aria-current={match.test(loc) ? 'page' : undefined}>
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />{n[key]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="desk-main">{children}</div>
    </div>
  );
}
