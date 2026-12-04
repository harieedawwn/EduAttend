import { useSyncExternalStore } from 'react';
import { vi } from '../../constants/vi';
import { PALETTES, usePrefs, type Palette, type ThemePref } from '../../app/prefs';
import { withReveal } from '../../app/themeSwitch';
import { Segmented, Switch } from '../../ui';
import { sound } from '../../sound/sound';

const watchTheme = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => mo.disconnect();
};

/** Settings → Màu giao diện: three palettes (each previewed in its own tokens) + Sáng/Tối/Theo máy. */
export function LookSection() {
  const { theme, palette, big, set } = usePrefs();
  const resolved = useSyncExternalStore(watchTheme, () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  const themes = (['light', 'dark', 'system'] as ThemePref[]).map((v) => ({ value: v, label: vi.settings.themes[v] }));
  const pick = (p: Palette) => {
    if (p === palette) return;
    sound.play('toggle');
    withReveal(() => void set({ palette: p }));
  };
  return (
    <>
      <h2 className="h2">{vi.settings.theme}</h2>
      <div className="look" role="radiogroup" aria-label={vi.settings.theme}>
        {PALETTES.map((p) => (
          <button key={p} type="button" role="radio" aria-checked={p === palette} className="look-opt" onClick={() => pick(p)}>
            <span className="look-sw" data-palette={p} data-theme={resolved} aria-hidden="true">
              <i className="look-sw-card" /><i className="look-sw-btn" />
            </span>
            <span className="look-l">{vi.settings.palettes[p]}</span>
          </button>
        ))}
      </div>
      <div className="look-mode">
        <Segmented label={vi.settings.themeMode} value={theme} options={themes} onChange={(v) => withReveal(() => void set({ theme: v }))} />
      </div>
      <div className="row"><span className="row-t">{vi.settings.bigText}</span><Switch label={vi.settings.bigText} checked={big} onChange={(v) => void set({ big: v })} /></div>
    </>
  );
}
