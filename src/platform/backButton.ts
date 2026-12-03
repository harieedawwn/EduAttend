// Android back button (bugs-1.0 #18): close the top open sheet → else go back in history → else on Home minimise
// (never exit mid-session). `Sheet` registers itself on a tiny stack while it is open.
type Closer = () => void;
const stack: Closer[] = [];

/** Register an open sheet; returns the function that removes it again. */
export function pushSheet(close: Closer): () => void {
  stack.push(close);
  return () => { const i = stack.lastIndexOf(close); if (i >= 0) stack.splice(i, 1); };
}

/** Closes the top sheet. true = a sheet was open and took the press. */
export function closeTopSheet(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top();
  return true;
}

export const sheetDepth = () => stack.length;

export type BackAction = 'sheet' | 'history' | 'minimize';

/** One press of the back button. `atHome`/`canGoBack` come from the router / history; the actions are injected for tests. */
export function handleBack(o: { atHome: boolean; canGoBack: boolean; goBack: () => void; minimize: () => void }): BackAction {
  if (closeTopSheet()) return 'sheet';
  if (!o.atHome && o.canGoBack) { o.goBack(); return 'history'; }
  o.minimize();
  return 'minimize';
}

let installed = false;
/** Native Android only; a no-op on web / Electron. */
export async function installBackButton(): Promise<void> {
  if (installed) return;
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) return;
  installed = true;
  const { App } = await import('@capacitor/app');
  void App.addListener('backButton', ({ canGoBack }) => {
    const h = location.hash.replace(/^#/, '');
    handleBack({ atHome: h === '' || h === '/', canGoBack: canGoBack || history.length > 1, goBack: () => history.back(), minimize: () => { void App.minimizeApp(); } });
  });
}
