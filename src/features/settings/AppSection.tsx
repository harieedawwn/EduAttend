import { useState } from 'react';
import { Download } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button } from '../../ui';
import { isElectron, isNative } from '../../platform/env';
import { openExternal } from '../../platform/openExternal';
import { APK_URL, EXE_URL } from '../../platform/urls';
import { checkNow, useUpdate } from '../../platform/updater';

/** Version + build, manual update check, and the app download links (platforms.md §1, §4). */
export function AppSection() {
  const checking = useUpdate((s) => s.checking);
  const [msg, setMsg] = useState('');
  const run = async () => {
    setMsg('');
    const r = await checkNow();
    setMsg(r === 'error' ? vi.update.checkFailed : r === 'none' ? vi.update.upToDate : r === 'ready' ? vi.update.ready : vi.update.nativeNeeded);
  };
  const links = [
    ...(isNative() ? [] : [{ label: vi.settings.android, url: APK_URL }]),
    ...(isElectron() ? [] : [{ label: vi.settings.windows, url: EXE_URL }]),
  ];
  return (
    <>
      <h2 className="h2">{vi.settings.sectionApp}</h2>
      <div className="list">
        <div className="row">
          <span className="row-t num">{vi.settings.version(__APP_VERSION__)}<span className="row-s">{vi.settings.build(__BUILD__)}</span></span>
          <Button onClick={() => void run()} disabled={checking}>{checking ? vi.update.checking : vi.update.check}</Button>
        </div>
        {msg && <div className="row" role="status"><span className="row-t">{msg}</span></div>}
      </div>
      {links.length > 0 && (
        <>
          <h2 className="h2">{vi.settings.getApp}</h2>
          <div className="list">
            {links.map((l) => (
              <button key={l.url} type="button" className="row" onClick={() => void openExternal(l.url)}>
                <span className="row-t">{l.label}</span><Download size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
