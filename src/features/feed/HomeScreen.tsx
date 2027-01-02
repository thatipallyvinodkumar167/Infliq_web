import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { BadgeCheck, CircleCheckBig, Ghost, Newspaper } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import type { Post, UserSummary } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { useOverlays } from '@/shell/nav';
import { useLayout, useTheme } from '@/theme';
import { Button, Empty, ErrorState, LoadMore, T, Tabs } from '@/ui';
import { Once, RefreshShine } from '@/ui/Motion';
import { StoriesRail } from '@/features/stories/StoriesRail';
import { Banners } from './Banners';
import { Halo, HomeLook } from './HomeLook';
import { settle, useDocumentScroll } from './lib';
import { PostCard, PostSkeleton } from './PostCard';
import { JoinCard, RightRail, SuggestedCreators } from './RightRail';

type Tab = 'you' | 'verified' | 'ghost';
const PAGE = 10;
// Survives leaving and returning to the home route.
let lastTab: Tab = 'you';

function useFeed(name: string, load: (p: { limit: number; offset: number }) => Promise<{ posts: Post[]; hasMore?: boolean }>, enabled: boolean) {
  return useOffsetList<Post>(['feed', name], async (p) => {
    const r = await load(p);
    if (!p.offset) await settle(r.posts);
    return { items: r.posts, hasMore: r.hasMore };
  }, { limit: PAGE, enabled });
}
type Feed = ReturnType<typeof useFeed>;

export default function HomeScreen() {
  const { c } = useTheme(); const { isMobile, isDesktop } = useLayout(); const status = useAuth((s) => s.status);
  const gate = useGate(); const setCreate = useOverlays((s) => s.setCreate);
  const [tab, setTab] = useState<Tab>(lastTab); lastTab = tab;
  // A stored session counts as signed in straight away, so the feed loads alongside the profile instead of after it.
  const authed = status !== 'guest'; const guest = status === 'guest';

  const home = useFeed('home', api.feed.home, authed && tab === 'you');
  const homeDone = home.isSuccess && !home.hasNextPage;
  // Explore is the guest feed, and continues the home feed once that runs out.
  const explore = useFeed('explore-all', (p) => api.feed.explore('all', p), tab === 'you' && (guest || (authed && homeDone)));
  const verified = useFeed('verified', api.feed.verified, tab === 'verified' && status !== 'loading');
  const ghost = useFeed('ghost-notes', api.feed.ghostNotes, tab === 'ghost' && status !== 'loading');
  const main = tab === 'verified' ? verified : tab === 'ghost' ? ghost : guest ? explore : home;

  const inHome = useMemo(() => new Set(home.items.map((p) => p.id)), [home.items]);
  const more = authed && tab === 'you' && homeDone ? explore.items.filter((p) => !inHome.has(p.id)) : [];
  const authors = useMemo(() => [...new Map((guest ? main.items : []).filter((p) => p.author && !p.is_anonymous).map((p) => [p.author!.id, p.author as UserSummary])).values()], [guest, main.items]);

  useEffect(() => { document.title = 'INFLIQ'; }, []);
  useDocumentScroll('home', !main.isPending);

  const empty = tab === 'verified' ? <Empty icon={BadgeCheck} title="No verified posts yet" body="Posts from verified creators will appear here." />
    : tab === 'ghost' ? <Empty icon={Ghost} title="No ghost notes right now" body="Ghost notes are anonymous and disappear after a while. Share the first one." action={{ label: 'Write a ghost note', onPress: () => gate('post a ghost note', () => setCreate(true)) }} />
      : guest ? <Empty icon={Newspaper} title="Nothing here yet" body="New public posts will appear here." />
        : <View style={{ gap: 20 }}><View style={{ gap: 3 }}><T size={20} weight="bold">Welcome to your feed</T><T tone="secondary">Follow a few people and their posts will appear here.</T></View><SuggestedCreators /></View>;

  return (
    <View role="main" style={{ flexDirection: 'row', justifyContent: 'center', gap: 24, width: '100%', maxWidth: 1700, alignSelf: 'center', paddingLeft: isMobile ? 0 : 24, paddingRight: isMobile ? 0 : isDesktop ? 28 : 24, paddingTop: isMobile ? 12 : 28, paddingBottom: isMobile ? 96 : 64 }}>
      <HomeLook />
      {/* The feed sits in the middle of the free space; on desktop the suggestions stay against the right edge. */}
      <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 620, gap: isMobile ? 14 : 20 }}>
        <T role="heading" aria-level={1} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>Home</T>
        <StoriesRail />
        <View style={{ paddingHorizontal: isMobile ? 10 : 0, gap: isMobile ? 14 : 18 }}>
          <Banners />
          {guest && !isDesktop ? <JoinCard slim /> : null}
          <div className="iq-tabs"><Tabs value={tab} onChange={(t) => { setTab(t); window.scrollTo(0, 0); }} tabs={[{ key: 'you', label: 'For you' }, { key: 'verified', label: 'Verified' }, { key: 'ghost', label: 'Ghost notes' }]} /></div>
          <RefreshShine on={main.isRefetching} />
          <List feed={main} empty={empty} />
          {authed && tab === 'you' && homeDone && (more.length || explore.isPending) ? (<>
            {home.items.length ? <View style={{ alignItems: 'center', gap: 4, paddingVertical: 22 }}><CircleCheckBig size={34} color={c.primaryText} strokeWidth={1.7} /><T size={17} weight="bold">You are all caught up</T><T size={14} tone="secondary">You have seen every post from people you follow.</T></View> : null}
            <T size={18} weight="bold" role="heading" aria-level={2}>Explore INFLIQ</T>
            <List feed={explore} items={more} />
          </>) : null}
        </View>
      </View>
      </View>
      {isDesktop ? <RightRail authors={authors} /> : null}
    </View>
  );
}

function List({ feed, items = feed.items, empty }: { feed: Feed; items?: Post[]; empty?: React.ReactNode }) {
  const { isMobile } = useLayout();
  // Room around each card for its shadow and glow, taken back by the margin, so the cards stay exactly where they were.
  const room = isMobile ? 7 : 11; const side = isMobile ? 10 : 24;
  if (feed.isPending) return <View style={{ gap: 18 }}><PostSkeleton /><PostSkeleton /></View>;
  if (feed.isError && !items.length) return <ErrorState error={feed.error} onRetry={() => { void feed.refetch(); }} />;
  return (<>
    {!items.length && !feed.hasNextPage ? empty : null}
    <View role="feed" aria-busy={feed.isFetchingNextPage} style={{ gap: isMobile ? 14 : 22 }}>
      {items.map((p, i) => (
        // Cards far behind the reader stay mounted but the browser skips painting them; `auto` remembers their real height.
        <div key={p.id} style={{ containIntrinsicSize: 'auto 720px', contentVisibility: i < items.length - 14 ? 'auto' : 'visible', padding: `${room}px ${side}px`, margin: `-${room}px -${side}px` }}><Halo><Once name="iq-settle" delay={i < 4 ? i * 70 : 0}><PostCard post={p} eager={i < 2} /></Once></Halo></div>
      ))}
    </View>
    <LoadMore enabled={feed.hasNextPage && !feed.isFetchNextPageError} loading={feed.isFetchingNextPage} onReach={() => { void feed.fetchNextPage(); }} />
    {feed.isFetchNextPageError ? <View style={{ alignItems: 'center', gap: 8, padding: 16 }}><T tone="secondary">More posts could not be loaded.</T><Button title="Try again" variant="secondary" size="sm" onPress={() => { void feed.fetchNextPage(); }} /></View> : null}
  </>);
}
