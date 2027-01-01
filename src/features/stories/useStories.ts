import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import type { Story, UserSummary } from '@/api/types';
import { useAuth } from '@/auth/store';

export type StoryGroup = { user: UserSummary; items: Story[]; own: boolean; unseen: boolean };
const live = (s: Story) => !s.expires_at || new Date(s.expires_at).getTime() > Date.now();

/** Active stories grouped by author: own first, then the server's unseen-first order; oldest to newest inside a group. */
export function useStories() {
  const status = useAuth((s) => s.status); const me = useAuth((s) => s.me);
  const q = useQuery({ queryKey: ['stories'], queryFn: api.posts.stories, enabled: status !== 'loading', staleTime: 60_000 });
  const groups = useMemo(() => {
    const by = new Map<string, StoryGroup>();
    for (const s of q.data?.stories ?? []) {
      // Anonymous stories have no profile to open them from.
      if (!s.author || !live(s)) continue;
      const g = by.get(s.author.id) ?? { user: s.author, items: [], own: s.isOwn || s.author.id === me?.id, unseen: false };
      g.items.push(s); g.unseen ||= !s.hasSeen;
      by.set(s.author.id, g);
    }
    const all = [...by.values()];
    all.forEach((g) => g.items.sort((a, b) => a.created_at.localeCompare(b.created_at)));
    return [...all.filter((g) => g.own), ...all.filter((g) => !g.own)];
  }, [q.data, me?.id]);
  return { ...q, groups };
}
