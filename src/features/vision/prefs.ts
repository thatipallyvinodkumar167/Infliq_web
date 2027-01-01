import { create } from 'zustand';
import { storage } from '@/lib/storage';

type Prefs = { volume: number; muted: boolean; rate: number; theatre: boolean; autoplay: boolean };
const KEY = 'vision.player';
/** Player choices that carry over between videos and visits. Speed resets on reload. */
export const usePlayerPrefs = create<Prefs & { set: (p: Partial<Prefs>) => void }>((set, get) => ({
  volume: 1, muted: false, theatre: false, autoplay: true, ...storage.json<Partial<Prefs>>(KEY, {}), rate: 1,
  set: (p) => { set(p); const { volume, muted, theatre, autoplay } = get(); storage.set(KEY, JSON.stringify({ volume, muted, theatre, autoplay })); },
}));
