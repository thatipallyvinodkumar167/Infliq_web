import { useAuth } from '@/auth/store';
import { storage } from '@/lib/storage';

/** Watch positions the server has not confirmed yet, so a dropped connection or a closed tab does not lose the viewer's place. */
type Saved = { user: string; at: Record<string, { t: number; d: number }> };
const KEY = 'vision.unsaved';
const LIMIT = 30;
const user = () => useAuth.getState().me?.id ?? '';
const read = (): Saved => { const s = storage.json<Saved | null>(KEY, null); return s && s.user === user() ? s : { user: user(), at: {} }; };
const write = (s: Saved) => (Object.keys(s.at).length ? storage.set(KEY, JSON.stringify(s)) : storage.remove(KEY));

export function keepUnsaved(id: string, t: number, d: number) {
  if (!user()) return;
  const s = read();
  delete s.at[id];
  s.at = Object.fromEntries([...Object.entries(s.at).slice(1 - LIMIT), [id, { t, d }]]);
  write(s);
}
/** Forgets a position once the server has that one. A newer position stays. */
export function dropUnsaved(id: string, t: number) {
  const s = read();
  if (s.at[id]?.t !== t) return;
  delete s.at[id];
  write(s);
}
/** Where to pick up, or null when the server already knows. */
export function unsavedPoint(id: string): number | null {
  const x = read().at[id];
  return x ? (x.t < 5 || (x.d > 0 && x.t > x.d * 0.95) ? 0 : x.t) : null;
}
useAuth.subscribe((s) => { if (s.status === 'guest') storage.remove(KEY); });
