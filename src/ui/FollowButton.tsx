import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { FollowStats } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { Button, Confirm, toast } from './index';

export const useStats = (userId?: string | null) => useQuery({ queryKey: ['stats', userId], queryFn: () => api.social.stats(userId!), enabled: !!userId });

/** Follow / Requested / Following. Reads and updates ['stats', userId], so every copy on screen agrees. */
export function FollowButton({ userId, username, size = 'sm', full, initial }: { userId: string; username: string; size?: 'sm' | 'md'; full?: boolean; initial?: boolean }) {
  const me = useAuth((s) => s.me); const gate = useGate();
  const { data } = useStats(userId);
  const [ask, setAsk] = useState(false);
  const on = data?.isFollowing ?? initial ?? false; const requested = !on && !!data?.isRequested;
  const m = useMutation<unknown, unknown, 'follow' | 'unfollow' | 'cancel'>({
    mutationFn: (a) => (a === 'follow' ? api.social.follow(userId) : a === 'unfollow' ? api.social.unfollow(userId) : api.social.cancelRequest(userId)),
    onSuccess: (r: any, a) => {
      queryClient.setQueryData<FollowStats>(['stats', userId], (s) => s && ({ ...s, isFollowing: a === 'follow' && !r?.requested, isRequested: a === 'follow' && !!r?.requested, followersCount: Math.max(0, s.followersCount + (a === 'follow' && !r?.requested ? 1 : a === 'unfollow' ? -1 : 0)) }));
      if (me) void queryClient.invalidateQueries({ queryKey: ['stats', me.id] });
      void queryClient.invalidateQueries({ queryKey: ['feed', 'home'] });
      setAsk(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (me?.id === userId) return null;
  return (<>
    <Button size={size} full={full} style={full ? { flex: 1 } : undefined} loading={m.isPending} variant={on || requested ? 'secondary' : 'primary'} title={on ? 'Following' : requested ? 'Requested' : 'Follow'}
      onPress={() => gate(`follow @${username}`, () => (on ? setAsk(true) : m.mutate(requested ? 'cancel' : 'follow')))} />
    <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={() => m.mutate('unfollow')} loading={m.isPending} title={`Unfollow @${username}?`} body="Their posts will stop appearing in your home feed. You can follow again at any time." action="Unfollow" />
  </>);
}
