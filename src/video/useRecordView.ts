import { useEffect } from 'react';
import { api } from '@/api/endpoints';
import { patchPost } from '@/api/query';
import { useAuth } from '@/auth/store';

const seen = new Set<string>();
/** Counts one view per video per visit, after two seconds of playback. The endpoint needs an account. */
export function useRecordView(id: string, playing: boolean) {
  const authed = useAuth((s) => s.status === 'authed');
  useEffect(() => {
    if (!authed || !playing || seen.has(id)) return;
    const t = setTimeout(() => {
      seen.add(id);
      api.posts.view(id).then((r) => { if (typeof r?.viewsCount === 'number') patchPost(id, () => ({ views_count: r.viewsCount })); }).catch(() => seen.delete(id));
    }, 2000);
    return () => clearTimeout(t);
  }, [id, playing, authed]);
}
