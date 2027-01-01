import { useSyncExternalStore } from 'react';
const subscribe = (f: () => void) => { document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); };
/** False while the tab is in the background. */
export const usePageVisible = () => useSyncExternalStore(subscribe, () => !document.hidden, () => true);
