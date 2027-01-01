import { useAuth, useGate } from '@/auth/store';
import { shareLink } from '@/lib/share';
import { toast } from '@/ui/toast';
import { api } from './endpoints';
import { errorMessage } from './client';
import { patchPost } from './query';
import type { Post } from './types';

const busy = new Set<string>();
/** Optimistic like / save / repost with rollback. Shared by feed cards, Shorts, Vision and the post page. */
export function usePostActions() {
  const gate = useGate();
  const toggle = (post: Pick<Post, 'id'>, on: boolean, flag: 'isLiked' | 'isSaved' | 'isReposted', count: 'likesCount' | 'savesCount' | 'repostsCount', call: () => Promise<any>) => {
    const k = `${post.id}:${flag}`;
    if (busy.has(k)) return;
    busy.add(k);
    const apply = (v: boolean) => patchPost(post.id, (p) => (Boolean(p[flag]) === v ? {} : { [flag]: v, [count]: Math.max(0, (p[count] ?? 0) + (v ? 1 : -1)) }));
    apply(on);
    call()
      .then((r) => { if (flag === 'isLiked' && typeof r?.likesCount === 'number') patchPost(post.id, () => ({ likesCount: r.likesCount })); })
      .catch((e) => { apply(!on); toast.error(errorMessage(e)); })
      .finally(() => busy.delete(k));
  };
  return {
    toggleLike: (p: Pick<Post, 'id' | 'isLiked'>) => gate('like posts', () => toggle(p, !p.isLiked, 'isLiked', 'likesCount', () => (p.isLiked ? api.engage.unlike(p.id) : api.engage.like(p.id)))),
    toggleSave: (p: Pick<Post, 'id' | 'isSaved'>) => gate('save posts', () => toggle(p, !p.isSaved, 'isSaved', 'savesCount', () => (p.isSaved ? api.engage.unsave(p.id) : api.engage.save(p.id)))),
    toggleRepost: (p: Pick<Post, 'id' | 'isReposted'>) => gate('repost', () => toggle(p, !p.isReposted, 'isReposted', 'repostsCount', () => (p.isReposted ? api.engage.unrepost(p.id) : api.engage.repost(p.id)))),
    share: async (p: Pick<Post, 'id'> & Partial<Pick<Post, 'title' | 'caption' | 'author' | 'is_anonymous'>>, path = `/post/${p.id}`) => {
      const how = await shareLink(path, shareTitle(p));
      if (!how || !isAuthed()) return;
      // The link is already shared, so a failed count is not worth an error message.
      try { await api.engage.share(p.id, how); patchPost(p.id, (x) => ({ sharesCount: (x.sharesCount ?? 0) + 1 })); } catch { /* not counted */ }
    },
  };
}
/** What the share sheet and the receiving app show above the link. */
const shareTitle = (p: Partial<Pick<Post, 'title' | 'caption' | 'author' | 'is_anonymous'>>) => {
  const text = (p.title || p.caption || '').trim().split('\n')[0];
  return text ? `${text.length > 80 ? `${text.slice(0, 79).trimEnd()}…` : text} · INFLIQ` : p.author && !p.is_anonymous ? `@${p.author.username} on INFLIQ` : 'INFLIQ';
};
const isAuthed = () => useAuth.getState().status === 'authed';
