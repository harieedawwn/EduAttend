import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/base.css';
import './ui/ui.css';
import './features/splash/splash.css';
import { App } from './app/App';
import { runSplash } from './features/splash/splash';
import { applyTheme, usePrefs } from './app/prefs';
import { sound } from './sound/sound';

// Splash first (cold start only), app renders underneath it.
applyTheme('system');
void runSplash();
sound.install();
void usePrefs.getState().load();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
