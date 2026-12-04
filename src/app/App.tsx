import { Redirect, Router, Route, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { Home } from '../features/home/Home';
import { ClassEntry } from '../features/card/ClassEntry';
import { StudentsPage } from '../features/students/StudentsPage';
import '../features/card/card.css';
import { ReportPage } from '../features/report/ReportPage';
import { RosterPage } from '../features/roster/RosterPage';
import { NewClass } from '../features/onboarding/NewClass';
import { JoinPage } from '../features/onboarding/JoinPage';
import { PeoplePage } from '../features/people/PeoplePage';
import { RecoveryHost } from '../features/people/RecoveryHost';
import { SettingsPage } from '../features/settings/SettingsPage';
import { DevUi } from './DevUi';
import { DeskShell } from '../features/desktop/DeskShell';
import { BookPage } from '../features/desktop/book/BookPage';
import { StatsPage } from '../features/desktop/stats/StatsPage';
import { StudentsDesk } from '../features/desktop/students/StudentsDesk';
import { useWide } from '../features/desktop/useWide';
import { GuideHost } from '../features/guide/GuideHost';
import { ToastHost } from '../ui';
import { UpdateHost } from '../platform/updater/UpdateHost';
import '../platform/updater/update.css';
import '../features/home/home.css';

export function App() {
  const wide = useWide();
  return (
    <Router hook={useHashLocation}>
      <DeskShell>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/new" component={NewClass} />
        <Route path="/join" component={JoinPage} />
        <Route path="/c/:id/report" component={ReportPage} />
        <Route path="/c/:id/roster" component={wide ? StudentsDesk : RosterPage} />
        <Route path="/c/:id/book" component={BookPage} />
        <Route path="/c/:id/stats" component={StatsPage} />
        <Route path="/c/:id/people" component={PeoplePage} />
        <Route path="/c/:id/students" component={StudentsPage} />
        <Route path="/c/:id" component={ClassEntry} />
        <Route path="/settings" component={SettingsPage} />
        <Route path="/dev/ui" component={DevUi} />
        <Route><Redirect to="/" replace /></Route>{/* unknown path: back to a real URL (bugs-1.0 #24) */}
      </Switch>
      </DeskShell>
      <ToastHost />
      <RecoveryHost />
      <UpdateHost />
      <GuideHost />
    </Router>
  );
}
