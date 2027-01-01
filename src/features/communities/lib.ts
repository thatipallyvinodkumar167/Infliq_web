import { useState } from 'react';
import { api } from '@/api/endpoints';
import { ApiError, errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Community } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { toast } from '@/ui';

export const CATEGORIES = ['General', 'Creators', 'Technology', 'Design', 'Photography', 'Music', 'Film', 'Sports', 'Gaming', 'Travel', 'Food', 'Education', 'Business', 'Health', 'Local'];
export const isMod = (c: Community) => c.role === 'owner' || c.role === 'admin' || c.role === 'moderator';

/** Applies a patch to one community in every cached list, search result and detail page. */
export function patchCommunity(id: string, patch: (c: Community) => Partial<Community>) {
  const one = (c: Community) => (c.id === id ? { ...c, ...patch(c) } : c);
  const walk = (d: any): any => {
    if (!d) return d;
    if (d.pages) return { ...d, pages: d.pages.map((p: any) => (p.items ? { ...p, items: p.items.map(one) } : p)) };
    if (d.communities) return { ...d, communities: d.communities.map(one) };
    return d.community ? { ...d, community: one(d.community) } : d;
  };
  queryClient.setQueriesData({ predicate: (q) => q.queryKey[0] === 'communities' || q.queryKey[0] === 'search' }, walk);
}

type Action = 'join' | 'leave' | 'request' | 'cancel';
export function useCommunityActions(c: Community) {
  const gate = useGate(); const [busy, setBusy] = useState(false);
  const run = (a: Action, done?: () => void) => {
    if (busy) return;
    const joined = a === 'join' ? 1 : a === 'leave' ? -1 : 0;
    const before = { isMember: c.isMember, joinStatus: c.joinStatus, role: c.role };
    const apply = () => patchCommunity(c.id, (x) => ({ isMember: a === 'join', joinStatus: a === 'join' ? 'member' : a === 'request' ? 'pending' : 'none', role: a === 'join' ? 'member' : null, membersCount: Math.max(0, (x.membersCount ?? 0) + joined) }));
    setBusy(true); apply();
    ({ join: api.communities.join, leave: api.communities.leave, request: api.communities.requestJoin, cancel: api.communities.cancelJoin })[a](c.id)
      .then(() => {
        toast.success(a === 'join' ? `You joined ${c.name}` : a === 'leave' ? `You left ${c.name}` : a === 'request' ? 'Request sent' : 'Request cancelled');
        void queryClient.invalidateQueries({ queryKey: ['communities', 'mine'] });
        void queryClient.invalidateQueries({ queryKey: ['communities', 'detail', c.id] });
        void queryClient.invalidateQueries({ queryKey: ['feed', 'community', c.id] });
        void queryClient.invalidateQueries({ queryKey: ['communities', 'members', c.id] });
        done?.();
      })
      .catch((e) => {
        patchCommunity(c.id, (x) => ({ ...before, membersCount: Math.max(0, (x.membersCount ?? 0) - joined) }));
        toast.error(errorMessage(e));
        if (e instanceof ApiError && e.status === 409) void queryClient.invalidateQueries({ queryKey: ['communities'] });
      })
      .finally(() => setBusy(false));
  };
  const bookmark = () => gate('save communities', () => {
    const on = !c.isBookmarked; patchCommunity(c.id, () => ({ isBookmarked: on }));
    (on ? api.communities.bookmark : api.communities.unbookmark)(c.id)
      .then(() => { toast.success(on ? 'Community saved' : 'Removed from saved'); void queryClient.invalidateQueries({ queryKey: ['communities', 'saved'] }); })
      .catch((e) => { patchCommunity(c.id, () => ({ isBookmarked: !on })); toast.error(errorMessage(e)); });
  });
  return { busy, run, bookmark, join: () => gate('join this community', () => run(c.is_private ? 'request' : 'join')) };
}
export const useIsOwner = (c?: Community | null) => { const me = useAuth((s) => s.me?.id); return !!c && (c.role === 'owner' || (!!me && c.creator_id === me)); };
