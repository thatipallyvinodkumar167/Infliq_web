import { QueryClient, useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import { ApiError } from './client';
import type { Post } from './types';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000, gcTime: 10 * 60_000, refetchOnWindowFocus: false,
      // A timed-out request already made the person wait 15 seconds: show the error instead of trying again.
      retry: (n, e) => n < 2 && !(e instanceof ApiError && (e.code === 'TIMEOUT' || (e.status >= 400 && e.status < 500))),
    },
  },
});

/** Offset pagination in fixed-size chunks. Stops on a short page or hasMore === false; drops duplicates that shift between pages. */
export function useOffsetList<T extends { id: string }>(key: QueryKey, fetchPage: (p: { limit: number; offset: number }) => Promise<{ items: T[]; hasMore?: boolean }>, opts: { limit?: number; enabled?: boolean } = {}) {
  const limit = opts.limit ?? 12;
  const q = useInfiniteQuery({
    queryKey: key, enabled: opts.enabled, initialPageParam: 0,
    queryFn: async ({ pageParam }) => { const r = await fetchPage({ limit, offset: pageParam }); return { ...r, items: r.items ?? [] }; },
    getNextPageParam: (last, _all, offset) => (last.items.length > 0 && (last.hasMore ?? last.items.length >= limit) ? offset + last.items.length : undefined),
  });
  const seen = new Set<string>();
  const items = (q.data?.pages.flatMap((p) => p.items) ?? []).filter((x) => !seen.has(x.id) && seen.add(x.id));
  return { ...q, items };
}

/** Applies a patch to one post everywhere it is cached (feeds, grids, detail), so counters never disagree between screens. */
export function patchPost(id: string, patch: (p: Post) => Partial<Post>) {
  const walk = (v: any): any => {
    if (Array.isArray(v)) { let hit = false; const n = v.map((x) => { const y = walk(x); if (y !== x) hit = true; return y; }); return hit ? n : v; }
    if (v && typeof v === 'object') {
      if (v.id === id && (('media' in v && 'caption' in v) || 'title' in v)) return { ...v, ...patch(v as Post) };
      let out = v;
      for (const k of ['pages', 'items', 'posts', 'post', 'shorts', 'stories', 'videos', 'video']) if (k in v) { const y = walk(v[k]); if (y !== v[k]) out = { ...out, [k]: y }; }
      return out;
    }
    return v;
  };
  queryClient.setQueriesData({}, (d: unknown) => (d ? walk(d) : d));
}
/** Removes a post from every cached list. */
export function dropPost(id: string) {
  const walk = (v: any): any => {
    if (Array.isArray(v)) return v.filter((x) => !(x?.id === id && 'media' in x)).map(walk);
    if (v && typeof v === 'object') { const out = { ...v }; for (const k of ['pages', 'items', 'posts', 'shorts', 'stories']) if (k in out) out[k] = walk(out[k]); return out; }
    return v;
  };
  queryClient.setQueriesData({ predicate: (q) => q.queryKey[0] !== 'post' }, (d: unknown) => (d ? walk(d) : d));
}
