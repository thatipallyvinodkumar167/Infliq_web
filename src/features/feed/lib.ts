import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { patchPost } from '@/api/query';
import type { Media, Post, Reaction, Story } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { usePostActions } from '@/api/usePostActions';
import { postHref } from '@/ui';
import { toast } from '@/ui/toast';

// ---------- media shape ----------
export const MIN_RATIO = 4 / 5;
export const MAX_RATIO = 1.91;
export const clampRatio = (r: number) => Math.min(MAX_RATIO, Math.max(MIN_RATIO, r));
export const stillOf = (m: Media) => (m.kind === 'video' ? m.thumbnail_url : m.cdn_url || m.thumbnail_url);

/** The API sends no dimensions, so natural ratios are measured once per media item and remembered for the session. */
const ratios = new Map<string, number>();
export const ratioOf = (id?: string) => (id ? ratios.get(id) : undefined);
export const rememberRatio = (id: string, w: number, h: number) => { if (w > 0 && h > 0) ratios.set(id, w / h); };

const measure = (m: Media) => new Promise<void>((done) => {
  const src = stillOf(m);
  if (!src || ratios.has(m.id)) return done();
  const img = new window.Image();
  img.onload = () => { rememberRatio(m.id, img.naturalWidth, img.naturalHeight); done(); };
  img.onerror = () => done();
  img.src = src;
});
/** Holds the skeleton until the first cards know their shape, so nothing above the fold jumps. Never waits longer than `cap`. */
export async function settle(posts: Post[], cap = 1200) {
  const first = posts.slice(0, 3).map((p) => p.media?.[0]).filter(Boolean) as Media[];
  await Promise.race([Promise.all(first.map(measure)), new Promise((r) => setTimeout(r, cap))]);
}

// ---------- one playing video ----------
const useActive = create<{ stack: string[] }>(() => ({ stack: [] }));
/** The most recent visible player wins: a post dialog pauses the card behind it, and two half-visible cards never play together. */
export function usePlaySlot(id: string, wants: boolean) {
  useEffect(() => {
    if (!wants) return;
    useActive.setState((s) => ({ stack: [...s.stack.filter((x) => x !== id), id] }));
    return () => useActive.setState((s) => ({ stack: s.stack.filter((x) => x !== id) }));
  }, [id, wants]);
  return useActive((s) => s.stack[s.stack.length - 1] === id) && wants;
}
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** False when the viewer turned autoplay off, saves data, or prefers less motion. Shares the settings screen's cache. */
export function useAutoplay() {
  const authed = useAuth((s) => s.status === 'authed');
  const { data } = useQuery({ queryKey: ['preferences'], queryFn: () => api.users.preferences(), enabled: authed, staleTime: 5 * 60_000 });
  const p = data?.preferences;
  return !reducedMotion() && p?.accessibility?.autoplayVideos !== false && !p?.dataSaver;
}

// ---------- reactions ----------
/** Posts do not say which reaction the viewer left, so it is kept for this session only. */
const useReactions = create<{ map: Record<string, Reaction | undefined> }>(() => ({ map: {} }));
const setReaction = (id: string, r?: Reaction) => useReactions.setState((s) => ({ map: { ...s.map, [id]: r } }));
useAuth.subscribe((s, prev) => { if (s.status !== prev.status) useReactions.setState({ map: {} }); });

export function useReaction(post: Post) {
  const gate = useGate(); const { toggleLike } = usePostActions();
  const reaction = useReactions((s) => s.map[post.id]);
  const send = (next: Reaction | undefined) => {
    const before = useReactions.getState().map[post.id];
    setReaction(post.id, next);
    return (next ? api.engage.react(post.id, next) : api.engage.unreact(post.id))
      .then((r: any) => { if (typeof r?.likesCount === 'number') patchPost(post.id, () => ({ likesCount: r.likesCount })); })
      .catch((e) => { setReaction(post.id, before); toast.error(errorMessage(e)); });
  };
  return {
    reaction,
    pick: (r: Reaction) => {
      // One at a time: the reaction must be gone before the like is recorded.
      if (r === 'like') { if (reaction) void send(undefined).then(() => { if (!post.isLiked) toggleLike(post); }); else toggleLike(post); return; }
      gate('react to posts', () => { void send(reaction === r ? undefined : r); });
    },
    /** Main button: removes a reaction if there is one, otherwise likes or unlikes. */
    press: () => (reaction ? gate('react to posts', () => { void send(undefined); }) : toggleLike(post)),
    /** Double-tap only ever likes. */
    like: () => { if (!post.isLiked && !reaction) toggleLike(post); },
  };
}

// ---------- ownership, views, links ----------
export const useIsMine = (post: Post) => {
  const me = useAuth((s) => s.me);
  return !!(post as Partial<Story>).isOwn || (!!me && (post.author?.id === me.id || post.author_id === me.id));
};
export const isGhost = (p: Post) => p.type === 'ghost_note' || p.is_anonymous || !p.author;

/** Shareable path. Stories live in the viewer, everything else has its own page. */
export const linkTo = (p: Post) => (p.type === 'story' && p.author ? `/stories/${p.author.username}?story=${p.id}` : postHref(p));

const viewed = new Set<string>();
export function recordView(id: string, after?: () => void) {
  if (viewed.has(id)) return;
  viewed.add(id);
  api.posts.view(id).then(after).catch(() => { viewed.delete(id); });
}
export const hashtagsIn = (s: string) => [...new Set((s.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.slice(1)))];

// ---------- document scroll ----------
let popAt = 0;
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { popAt = Date.now(); });
const offsets = new Map<string, number>();
/** The document is shared by every route: a fresh visit starts at the top, Back returns to where the reader was. */
export function useDocumentScroll(key: string, ready = true) {
  const back = useRef(Date.now() - popAt < 800);
  const done = useRef(false);
  useLayoutEffect(() => {
    if (done.current || !ready) return;
    done.current = true;
    const y = back.current ? offsets.get(key) ?? 0 : 0;
    window.scrollTo(0, y);
    if (y) requestAnimationFrame(() => window.scrollTo(0, y));
  }, [key, ready]);
  useEffect(() => {
    const save = () => { if (done.current) offsets.set(key, window.scrollY); };
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [key]);
}

/** Mounts a lazy dialog on first open and keeps it mounted so its closing animation can run. */
export function useOpened(open: boolean) {
  const [once, setOnce] = useState(open);
  useEffect(() => { if (open) setOnce(true); }, [open]);
  return once || open;
}
