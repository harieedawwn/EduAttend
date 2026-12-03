import { useEffect } from 'react';
import { Download } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Sheet, useToast } from '../../ui';
import { isElectron } from '../env';
import { syncElectronTheme } from '../electronTheme';
import { APK_URL } from '../urls';
import { openExternal } from '../openExternal';
import { applyNow, consumeUpdated, startUpdates, useUpdate } from './index';

/** Mounted once in App: runs the update schedule, shows the toasts, the "Có gì mới" sheet and the native-update banner. */
export function UpdateHost() {
  const toast = useToast();
  const { ready, nativeNeeded, notes, setNotes } = useUpdate();

  useEffect(() => {
    startUpdates();
    syncElectronTheme();
    void consumeUpdated().then((u) => {
      if (u) toast.show(vi.update.updated(u.version), undefined, { label: vi.update.whatsNew, run: () => setNotes(u) });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- run once at start

  useEffect(() => {
    // Electron installs at quit; offer "Mở lại ngay". Web/Android apply silently when hidden, so no toast there.
    if (ready !== false && isElectron()) toast.show(vi.update.ready, undefined, { label: vi.update.restart, run: () => void applyNow() });
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps -- toast helper is stable enough

  return (
    <>
      {nativeNeeded && (
        <div className="update-banner" role="status">
          <span className="update-banner-t">{vi.update.nativeNeeded}</span>
          <Button variant="primary" onClick={() => void openExternal(APK_URL)}><Download size={18} strokeWidth={1.75} aria-hidden="true" />{vi.update.download}</Button>
        </div>
      )}
      <Sheet open={!!notes} onClose={() => setNotes(null)} title={notes ? vi.update.notesTitle(notes.version) : ''}>
        {notes && (notes.notes.length
          ? <ul className="notes">{notes.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
          : <p className="notes">{vi.update.noNotes}</p>)}
      </Sheet>
    </>
  );
}
