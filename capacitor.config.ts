import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'vn.eduattend.app',
  appName: 'EduAttend',
  webDir: 'dist',
  android: { backgroundColor: '#FDFBF4' },
  server: { androidScheme: 'https' },
  plugins: {
    CapacitorUpdater: { autoUpdate: false },
    SplashScreen: { launchAutoHide: false, launchFadeOutDuration: 0, backgroundColor: '#FDFBF4' },
    StatusBar: { overlaysWebView: true },
  },
};
export default config;
