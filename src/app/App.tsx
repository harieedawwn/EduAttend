import { Router, Route, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { Home } from '../features/home/Home';
import { SessionPlaceholder } from '../features/home/SessionPlaceholder';
import { RosterPage } from '../features/roster/RosterPage';
import { NewClass } from '../features/onboarding/NewClass';
import { SettingsPage } from '../features/settings/SettingsPage';
import { DevUi } from './DevUi';
import { ToastHost } from '../ui';
import { UpdateHost } from '../platform/updater/UpdateHost';
import '../platform/updater/update.css';
import '../features/home/home.css';

export function App() {
  return (
    <Router hook={useHashLocation}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/new" component={NewClass} />
        <Route path="/c/:id/roster" component={RosterPage} />
        <Route path="/c/:id" component={SessionPlaceholder} />
        <Route path="/settings" component={SettingsPage} />
        <Route path="/dev/ui" component={DevUi} />
        <Route component={Home} />
      </Switch>
      <ToastHost />
      <UpdateHost />
    </Router>
  );
}
