import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import type { Preferences } from '@/api/types';
import { useAuth } from '@/auth/store';
import { storage } from '@/lib/storage';
import { useContrast } from '@/theme';
import { useTextSize } from '@/ui/Text';
import { prefsQuery } from './parts';

export type DevicePrefs = { reduceMotion: boolean; autoplayVideos: boolean; showCaptions: boolean; dataSaver: boolean };
/** Synchronous copy for players and other code that cannot wait for the query. */
export const devicePrefs = (): DevicePrefs => storage.json('prefs', { reduceMotion: false, autoplayVideos: true, showCaptions: false, dataSaver: false });

function applyPrefs(p: Preferences) {
  const a = p.accessibility;
  storage.set('prefs', JSON.stringify({ reduceMotion: a.reduceMotion, autoplayVideos: a.autoplayVideos, showCaptions: a.showCaptions, dataSaver: p.dataSaver } satisfies DevicePrefs));
  if (useTextSize.getState().size !== a.textSize) useTextSize.getState().set(a.textSize);
  motion(a.reduceMotion);
  if (useContrast.getState().high !== a.increaseContrast) useContrast.getState().setHigh(a.increaseContrast);
}
function motion(reduce: boolean) {
  const id = 'infliq-reduce-motion'; const el = document.getElementById(id);
  if (!reduce) return el?.remove();
  if (el) return;
  const s = document.createElement('style'); s.id = id;
  s.textContent = '*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}';
  document.head.appendChild(s);
}
/** Applies saved accessibility preferences. Mounted by settings; mount it in the shell to cover every page from first load. */
export function usePreferenceEffects() {
  const authed = useAuth((s) => s.status === 'authed');
  const { data } = useQuery({ ...prefsQuery, enabled: authed });
  useEffect(() => { motion(devicePrefs().reduceMotion); }, []);
  useEffect(() => { if (data) applyPrefs(data.preferences); }, [data]);
}

/** Reports visible time about once a minute. Mount once in the shell; without it "Time spent" only counts other devices. */
export function useTimeTracker() {
  const authed = useAuth((s) => s.status === 'authed');
  useEffect(() => {
    if (!authed) return;
    let pending = 0, last = Date.now(), seen = !document.hidden;
    const collect = () => { const now = Date.now(); if (seen) pending += Math.min(90, (now - last) / 1000); last = now; };
    const flush = () => { collect(); const n = Math.round(pending); if (n < 5) return; pending = 0; void api.users.logTime(n).catch(() => { pending += n; }); };
    const vis = () => { collect(); seen = !document.hidden; if (document.hidden) flush(); };
    const t = setInterval(flush, 60_000);
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [authed]);
}
