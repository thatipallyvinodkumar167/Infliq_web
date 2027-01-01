import { queryClient } from '@/api/query';
import type { VisionVideo } from '@/api/types';

export const CATEGORIES = ['Tech', 'Music', 'Education', 'Vlog', 'Gaming', 'Fitness'];
export const visionTitle = (v: Pick<VisionVideo, 'title' | 'description'>) => v.title?.trim() || v.description?.trim().split('\n')[0].slice(0, 120) || 'Untitled video';
export const isPlayable = (v: VisionVideo) => !!v.playback && v.playback.status !== 'failed' && !!(v.playback.hlsUrl || v.playback.cdnUrl);
export const creator = (v: VisionVideo) => v.author?.username ?? 'Ghost Note';

/** 0 to 1, or null when there is no watch history. */
export function watchedPart(v: VisionVideo): number | null {
  const pos = v.watchProgress?.positionSeconds ?? 0; const d = v.durationSeconds || v.watchProgress?.durationSeconds || 0;
  if (v.watchProgress?.completed) return 1;
  return pos > 0 && d > 0 ? Math.min(1, pos / d) : null;
}
/** Where to pick up again; 0 when barely started or practically finished. */
export function resumePoint(v: VisionVideo): number {
  const pos = v.watchProgress?.positionSeconds ?? 0; const d = v.durationSeconds || v.watchProgress?.durationSeconds || 0;
  return v.watchProgress?.completed || pos < 5 || (d > 0 && pos > d * 0.95) ? 0 : pos;
}

const KEYS = ['pages', 'items', 'videos', 'video', 'relatedVideos'];
const walk = (x: any, id: string): VisionVideo | undefined => {
  if (!x || typeof x !== 'object') return undefined;
  if (Array.isArray(x)) { for (const y of x) { const hit = walk(y, id); if (hit) return hit; } return undefined; }
  if (x.id === id && 'playback' in x) return x;
  for (const k of KEYS) if (k in x) { const hit = walk(x[k], id); if (hit) return hit; }
  return undefined;
};
/** The video as already seen in a list, so the watch page can show its poster and start before its own request returns. */
export function cachedVideo(id: string): VisionVideo | undefined {
  let found: VisionVideo | undefined;
  // Prefer a copy that knows how far the viewer got.
  for (const [, d] of queryClient.getQueriesData({ queryKey: ['vision'] })) { const hit = walk(d, id); if (hit?.watchProgress) return hit; found ??= hit; }
  return found;
}
/** Keeps cached copies in step with what was just watched. */
export function rememberProgress(id: string, positionSeconds: number, durationSeconds: number) {
  const patch = (x: any): any => {
    if (Array.isArray(x)) return x.map(patch);
    if (!x || typeof x !== 'object') return x;
    if (x.id === id && 'playback' in x) return { ...x, watchProgress: { ...x.watchProgress, positionSeconds, durationSeconds, completed: durationSeconds > 0 && positionSeconds >= durationSeconds * 0.95 } };
    const out = { ...x };
    for (const k of KEYS) if (k in out) out[k] = patch(out[k]);
    return out;
  };
  queryClient.setQueriesData({ queryKey: ['vision'] }, (d: unknown) => (d ? patch(d) : d));
}
