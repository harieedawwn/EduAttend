// ≥ 960 px wide (spec v2 §5): the desktop workspace; below that the phone UI.
import { useSyncExternalStore } from 'react';

export const WIDE_QUERY = '(min-width: 960px)';
const mq = () => (typeof matchMedia === 'function' ? matchMedia(WIDE_QUERY) : null);
const subscribe = (cb: () => void) => { const m = mq(); m?.addEventListener('change', cb); return () => m?.removeEventListener('change', cb); };
export const useWide = () => useSyncExternalStore(subscribe, () => mq()?.matches ?? false, () => false);
