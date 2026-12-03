import { Router, Route, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { Home } from './Home';
import { SettingsPage } from '../features/settings/SettingsPage';
import { DevUi } from './DevUi';
import { ToastHost } from '../ui';
import { UpdateHost } from '../platform/updater/UpdateHost';
import '../platform/updater/update.css';

export function App() {
  return (
    <Router hook={useHashLocation}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/settings" component={SettingsPage} />
        <Route path="/dev/ui" component={DevUi} />
        <Route component={Home} />
      </Switch>
      <ToastHost />
      <UpdateHost />
    </Router>
  );
}
