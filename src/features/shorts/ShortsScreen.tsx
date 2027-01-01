import React, { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { lazy } from '@/lib/lazy';
import { loadHls } from '@/video/VideoPlayer';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, Clapperboard, X } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import type { Post } from '@/api/types';
import { compact } from '@/lib/format';
import { DarkZone, useLayout, useTheme } from '@/theme';
import { Button, Dialog, Empty, ErrorState, IconButton, Skeleton, Spinner, T, toast } from '@/ui';
import { MediaTabs } from '@/video/MediaTabs';
import { useVideoKeys } from '@/video/keys';
import { ShortSlide } from './ShortSlide';

const Comments = lazy(() => import('@/features/comments/Comments').then((m) => ({ default: m.Comments })));
const PostMenu = lazy(() => import('@/features/feed/PostMenu').then((m) => ({ default: m.PostMenu })));
const PANEL = 400;

// Fetch the streaming library while the feed request is still in flight.
void loadHls().catch(() => {});

export default function ShortsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  useEffect(() => {
    document.title = 'Shorts · INFLIQ';
    // This screen scrolls its own snap container; the document must stay still behind it.
    const s = document.body.style; const was = s.overflow;
    s.overflow = 'hidden'; window.scrollTo(0, 0);
    return () => { s.overflow = was; };
  }, []);
  return <DarkZone><Feed key={id ?? ''} startId={id || undefined} /></DarkZone>;
}

function Feed({ startId }: { startId?: string }) {
  const { c } = useTheme(); const router = useRouter();
  const { width, height, isMobile, isDesktop } = useLayout();
  const list = useOffsetList<Post>(['feed', 'shorts'], (p) => api.feed.shorts(p).then((r) => ({ items: r.shorts, hasMore: r.hasMore })), { limit: 6 });
  const listed = !startId || list.items.some((p) => p.id === startId);
  const single = useQuery({ queryKey: ['post', startId], queryFn: () => api.posts.get(startId!), enabled: !!startId && !listed });
  const settled = list.isSuccess || list.isError;
  const ready = settled && (listed || !single.isPending);

  // The order is fixed once shown: a refetch may add or remove items, but never moves the one being watched.
  const order = useRef<string[]>([]);
  const items = useMemo(() => {
    if (!ready) return [];
    const byId = new Map(list.items.map((p) => [p.id, p]));
    const first = single.data?.post;
    if (first && !byId.has(first.id)) byId.set(first.id, first);
    if (!order.current.length && startId && !listed && byId.has(startId)) order.current.push(startId);
    for (const p of list.items) if (!order.current.includes(p.id)) order.current.push(p.id);
    return order.current.map((x) => byId.get(x)).filter((p): p is Post => !!p);
  }, [ready, list.items.length, list.data, single.data, startId, listed]); // eslint-disable-line react-hooks/exhaustive-deps

  const box = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const target = useRef(0);
  const [comments, setComments] = useState(false);
  const [menu, setMenu] = useState(false);
  const [settledId, setSettledId] = useState<string>();
  const current: Post | undefined = items[index];

  const placed = useRef(false);
  useLayoutEffect(() => {
    if (!items.length || placed.current || !box.current) return;
    placed.current = true;
    const i = Math.max(0, items.findIndex((p) => p.id === startId));
    if (i) { box.current.scrollTop = i * box.current.clientHeight; target.current = i; setIndex(i); }
  }, [items, startId]);

  useEffect(() => { if (startId && ready && !listed && single.isError) toast.error('That short is not available any more.'); }, [startId, ready, listed, single.isError]);

  const currentId = current?.id;
  useEffect(() => {
    if (!currentId || !placed.current) return;
    const url = `/shorts?id=${currentId}`;
    if (window.location.pathname === '/shorts' && window.location.pathname + window.location.search !== url) window.history.replaceState(window.history.state, '', url);
  }, [currentId]);

  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = list;
  useEffect(() => { if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError && index >= items.length - 3) void fetchNextPage(); }, [index, items.length, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  const last = items.length; // the closing slide
  const go = useCallback((to: number) => {
    const el = box.current;
    if (!el) return;
    target.current = Math.min(last, Math.max(0, to));
    el.scrollTo({ top: target.current * el.clientHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [last]);
  const next = useCallback(() => go(target.current + 1), [go]);
  const prev = useCallback(() => go(target.current - 1), [go]);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (settle.current) clearTimeout(settle.current); }, []);
  const onScroll = () => {
    const el = box.current!;
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (i !== index) setIndex(i);
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => { target.current = Math.round(el.scrollTop / el.clientHeight); }, 120);
  };

  useVideoKeys((k) => {
    if (k === 'ArrowDown' || k === 'j' || k === 'PageDown') { next(); return true; }
    if (k === 'ArrowUp' || k === 'k' || k === 'PageUp') { prev(); return true; }
    if (k === 'c' && current) { setComments((v) => !v); return true; }
    if (k === 'Escape' && comments) { setComments(false); return true; }
    return false;
  });

  const side = comments && isDesktop;
  const room = width - 76 - (side ? PANEL + 24 : 0) - 2 * 90;
  const h = Math.max(320, Math.min(height - 48, (room * 16) / 9));
  const stage = useMemo(() => (isMobile ? { w: width, h: height } : { w: Math.round((h * 9) / 16), h: Math.round(h) }), [isMobile, width, height, h]);
  // With little room beside the video the arrows would cover the action rail, so they move above it.
  const tight = (width - 76 - (side ? PANEL + 24 : 0) - stage.w) / 2 < 74 + 24 + 52 + 12;
  const openComments = useCallback(() => setComments((v) => !v), []);
  const openMenu = useCallback(() => setMenu(true), []);

  const shell = { position: 'relative', display: 'flex', width: '100%', height: '100dvh', background: isMobile ? '#000' : c.bg, overflow: 'hidden' } as const;
  if (!ready) return (
    <main style={{ ...shell, alignItems: 'center', justifyContent: 'center' }} aria-busy>
      <Skeleton w={stage.w} h={stage.h} r={isMobile ? 0 : 20} />
      <div style={{ position: 'absolute', width: stage.w, height: stage.h, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 12, padding: `0 16px ${isMobile ? 84 : 28}px`, boxSizing: 'border-box' }}><View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Skeleton w={38} h={38} r={38} style={{ backgroundColor: c.border }} /><Skeleton w={120} style={{ backgroundColor: c.border }} /></View><Skeleton w="70%" style={{ backgroundColor: c.border }} /></div>
    </main>
  );
  if (!items.length) return (
    <main style={{ ...shell, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      {list.isError ? <ErrorState error={list.error} onRetry={() => void list.refetch()} /> : <Empty icon={Clapperboard} title="No shorts yet" body="Short videos from creators will play here." action={{ label: 'Explore posts', onPress: () => router.push('/explore' as any) }} />}
    </main>
  );

  return (
    <main style={shell}>
      <div ref={box} onScroll={onScroll} aria-label="Shorts" style={{ flex: 1, minWidth: 0, height: '100%', overflowY: 'scroll', scrollSnapType: 'y mandatory', overscrollBehavior: 'contain', scrollbarWidth: 'none' }}>
        {items.map((p, i) => {
          const d = Math.abs(i - index);
          return (
            <section key={p.id} inert={i !== index} aria-label={`Short by ${p.author?.username ?? 'Ghost Note'}`} style={{ height: '100%', scrollSnapAlign: 'start', scrollSnapStop: 'always', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {d <= 3 ? <ShortSlide post={p} active={i === index} near={i === index || (i === index + 1 && settledId === current?.id)} eager={d <= 1} stage={stage} mobile={isMobile} commentsOpen={comments && i === index} onComments={openComments} onMore={openMenu} onNext={next} onSettled={setSettledId} /> : null}
            </section>
          );
        })}
        <section inert={index !== last} style={{ height: '100%', scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, boxSizing: 'border-box' }}>
          {isFetchNextPageError ? <ErrorState error={list.error} onRetry={() => void fetchNextPage()} /> : hasNextPage ? <Spinner /> : (<>
            <T size={20} weight="bold">You are all caught up</T>
            <T tone="secondary" align="center">You have seen every short for now.</T>
            <View style={{ flexDirection: 'row', gap: 10 }}><Button title="Back to the start" onPress={() => go(0)} /><Button title="Watch Vision" variant="secondary" onPress={() => router.push('/vision' as any)} /></View>
          </>)}
        </section>
      </div>

      {isMobile ? <div style={{ position: 'absolute', top: 'calc(12px + env(safe-area-inset-top))', left: 72, right: 72 }}><MediaTabs value="shorts" overlay /></div> : tight && height < 660 ? null : (
        <div style={{ position: 'absolute', right: side ? PANEL + 48 : 24, ...(tight ? { top: 24 } : { top: '50%', transform: 'translateY(-50%)' }), display: 'flex', flexDirection: 'column', gap: 12 }}>
          <IconButton label="Previous short" size={52} bg={c.elevated} disabled={index === 0} onPress={prev} icon={<ChevronUp size={25} color={c.text} />} />
          <IconButton label="Next short" size={52} bg={c.elevated} disabled={index >= last} onPress={next} icon={<ChevronDown size={25} color={c.text} />} />
        </div>
      )}

      {side && current ? (
        <aside aria-label="Comments" style={{ width: PANEL, flexShrink: 0, margin: '24px 24px 24px 0', display: 'flex', flexDirection: 'column', background: c.card, border: `1px solid ${c.hairline}`, borderRadius: 20, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: 58, paddingLeft: 20, paddingRight: 10, borderBottomWidth: 1, borderColor: c.hairline }}>
            <T size={17} weight="bold" role="heading" aria-level={2} style={{ flex: 1 }}>Comments{current.commentsCount ? ` ${compact(current.commentsCount)}` : ''}</T>
            <IconButton label="Close comments" onPress={() => setComments(false)} icon={<X size={20} color={c.text} />} />
          </View>
          <View style={{ flex: 1, minHeight: 0 }}><Suspense fallback={<Spinner />}><Comments key={current.id} postId={current.id} postAuthorId={current.author_id} disabled={current.commentsDisabled} fill /></Suspense></View>
        </aside>
      ) : null}
      {!isDesktop && current ? (
        <Dialog open={comments} onClose={() => setComments(false)} title={`Comments${current.commentsCount ? ` ${compact(current.commentsCount)}` : ''}`} pad={false}>
          <View style={{ height: height * 0.62 }}><Suspense fallback={<Spinner />}><Comments key={current.id} postId={current.id} postAuthorId={current.author_id} disabled={current.commentsDisabled} fill /></Suspense></View>
        </Dialog>
      ) : null}
      {menu && current ? <Suspense fallback={null}><PostMenu post={current} open onClose={() => setMenu(false)} /></Suspense> : null}
    </main>
  );
}
