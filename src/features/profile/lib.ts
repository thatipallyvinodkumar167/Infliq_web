import { useEffect, useState } from 'react';
import { useInfiniteQuery, useQuery, type QueryKey } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import { http } from '@/api/client';
import { queryClient, useOffsetList } from '@/api/query';
import type { Post, Profile, UserSummary } from '@/api/types';
import { useAuth } from '@/auth/store';
import { toast } from '@/ui';

export const CHUNK = 12;

/** Only http(s) links are ever rendered: the API accepts any URL scheme for `website`. */
export function safeUrl(raw?: string | null): URL | null {
  if (!raw) return null;
  try { const u = new URL(raw); return u.protocol === 'https:' || u.protocol === 'http:' ? u : null; } catch { return null; }
}
/** Props that turn a T into an outbound link. */
export const externalLink = (href: string) => ({ href, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer nofollow' } }) as object;

export function useDebounced<V>(value: V, ms = 350): V {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function useProfile(username: string) {
  const { me, status } = useAuth();
  const isOwn = !!me && me.username.toLowerCase() === username.toLowerCase();
  const q = useQuery({ queryKey: ['user', username.toLowerCase()], queryFn: () => api.users.byUsername(username), enabled: !!username && status !== 'loading' && !isOwn });
  const user: Profile | undefined = isOwn ? me : ((q.data as any)?.user ?? q.data);
  return { user, isOwn, isPending: !isOwn && q.isPending, error: isOwn ? null : q.error, refetch: q.refetch };
}

// ---------- lists ----------
export const postsKey = (id: string, type: 'post' | 'short') => ['feed', 'profile', id, type];
/** Always filtered by type: an unfiltered author query would also return that person's anonymous ghost notes. */
export const useAuthorPosts = (id: string | undefined, type: 'post' | 'short', enabled: boolean) =>
  useOffsetList<Post>(postsKey(id ?? '', type), async (p) => ({ items: (await api.posts.list({ authorId: id, type, ...p })).posts }), { limit: CHUNK, enabled: enabled && !!id });

/**
 * For endpoints that drop deleted posts after paging: a short page does not mean the end, so the offset
 * moves by the page size and it stops at the first page that adds nothing new.
 */
export function useGappyPosts(key: QueryKey, path: string, enabled: boolean) {
  const q = useInfiniteQuery({
    queryKey: key, enabled, initialPageParam: 0, refetchOnMount: 'always',
    queryFn: async ({ pageParam, signal }) => ({ items: (await http.get<{ posts: Post[] }>(path, { limit: CHUNK * 2, offset: pageParam }, signal)).posts ?? [] }),
    getNextPageParam: (last, all, offset) => (last.items.some((p) => !all.slice(0, -1).some((x) => x.items.some((y) => y.id === p.id))) ? offset + CHUNK * 2 : undefined),
  });
  const seen = new Set<string>();
  const items = (q.data?.pages.flatMap((p) => p.items) ?? []).filter((x) => !seen.has(x.id) && seen.add(x.id));
  return { ...q, items };
}

// ---------- relationships ----------
export type Rel = 'blocked' | 'muted' | 'restricted' | 'closeFriends';
const REL: Record<Rel, { list: () => Promise<any>; add: (id: string) => Promise<any>; remove: (id: string) => Promise<any> }> = {
  blocked: { list: api.social.blocked, add: api.social.block, remove: api.social.unblock },
  muted: { list: api.social.muted, add: api.social.mute, remove: api.social.unmute },
  restricted: { list: api.social.restricted, add: api.social.restrict, remove: api.social.unrestrict },
  closeFriends: { list: api.social.closeFriends, add: api.social.addCloseFriend, remove: api.social.removeCloseFriend },
};
const relKey = (r: Rel) => ['profile', 'relation', r];
export function useRelation(rel: Rel, userId: string | undefined, enabled: boolean) {
  const q = useQuery({ queryKey: relKey(rel), queryFn: async () => ((await REL[rel].list())[rel] ?? []) as UserSummary[], enabled: enabled && !!userId });
  return { on: !!q.data?.some((u) => u.id === userId), isPending: q.isPending };
}
export async function setRelation(rel: Rel, user: UserSummary, on: boolean) {
  await (on ? REL[rel].add(user.id) : REL[rel].remove(user.id));
  queryClient.setQueryData<UserSummary[]>(relKey(rel), (l) => (on ? [user, ...(l ?? []).filter((u) => u.id !== user.id)] : (l ?? []).filter((u) => u.id !== user.id)));
  if (rel === 'blocked') { void queryClient.invalidateQueries({ queryKey: ['stats'] }); void queryClient.invalidateQueries({ queryKey: ['vision'] }); }
  if (rel === 'blocked' || rel === 'muted') void queryClient.invalidateQueries({ queryKey: ['feed'] });
}

export async function shareProfile(username: string) {
  const url = `${window.location.origin}/u/${encodeURIComponent(username)}`;
  try {
    if ('share' in navigator && matchMedia('(pointer: coarse)').matches) await navigator.share({ url, title: `@${username} on INFLIQ` });
    else { await navigator.clipboard.writeText(url); toast.success('Profile link copied'); }
  } catch (e) { if ((e as Error)?.name !== 'AbortError') toast.error('Could not share this profile.'); }
}

export const TYPE_LABEL: Record<string, string> = { post: 'Post', short: 'Short', vision: 'Vision', story: 'Story', ghost_note: 'Ghost Note', verified_voice: 'Verified Voice' };
