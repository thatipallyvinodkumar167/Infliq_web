import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Compass, History, SearchX, X } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import { useAuth } from '@/auth/store';
import { CommunityRow } from '@/features/communities/parts';
import { plural } from '@/lib/format';
import { storage } from '@/lib/storage';
import { useLayout, useTheme } from '@/theme';
import { Avatar, Card, Chip, Empty, ErrorState, GridSkeleton, IconButton, LoadMore, Page, PostGrid, SectionTitle, Skeleton, T, Tabs, Tap, UserRow, Username } from '@/ui';
import { FollowButton } from '@/ui/FollowButton';
import { HashtagRow, tagHref } from './hashtags';
import { Mosaic, MosaicSkeleton } from './Mosaic';
import { SearchBox, useDebounced } from './SearchBox';

type Tab = 'top' | 'people' | 'posts' | 'communities' | 'tags';
const TABS: { key: Tab; label: string }[] = [{ key: 'top', label: 'Top' }, { key: 'people', label: 'People' }, { key: 'posts', label: 'Posts' }, { key: 'communities', label: 'Communities' }, { key: 'tags', label: 'Tags' }];
const RECENT = 'recentSearches';
const isTab = (v?: string): v is Tab => TABS.some((t) => t.key === v);

export default function ExploreScreen() {
  const params = useLocalSearchParams<{ q?: string; tab?: string }>(); const router = useRouter(); const { isMobile } = useLayout();
  const urlQ = typeof params.q === 'string' ? params.q : '';
  const [text, setText] = useState(urlQ); const q = useDebounced(text.trim());
  const [recent, setRecent] = useState<string[]>(() => storage.json<string[]>(RECENT, []));
  const [focus, setFocus] = useState(false);
  const tab: Tab = isTab(params.tab) ? params.tab : 'top';
  const input = useRef<any>(null); const list = useRef<any>(null); const pushed = useRef(urlQ);

  useEffect(() => { document.title = `${q ? `${q} · Search` : 'Explore'} · INFLIQ`; }, [q]);
  useEffect(() => { if (q !== pushed.current) { pushed.current = q; router.setParams({ q: q || undefined, ...(q ? {} : { tab: undefined }) } as any); } }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  // Back, forward and links that change ?q= win over the field.
  useEffect(() => { if (urlQ !== pushed.current) { pushed.current = urlQ; setText(urlQ); } }, [urlQ]);

  const save = (items: string[]) => { setRecent(items); storage.set(RECENT, JSON.stringify(items)); };
  const remember = (v: string) => { const s = v.trim(); if (s.length > 1) save([s, ...recent.filter((x) => x.toLowerCase() !== s.toLowerCase())].slice(0, 10)); };
  const stops = () => Array.from((list.current as HTMLElement | null)?.querySelectorAll<HTMLElement>('[data-hit] a, [data-hit] [role="button"]:first-child') ?? []).filter((el, i, all) => all.findIndex((o) => o.closest('[data-hit]') === el.closest('[data-hit]')) === i);
  const step = (dir: 1 | -1) => {
    const els = stops(); const i = els.indexOf(document.activeElement as HTMLElement); const next = i + dir;
    if (next < 0) input.current?.focus(); else els[Math.min(next, els.length - 1)]?.focus();
  };
  useEffect(() => {
    const el = list.current as HTMLElement | null; if (!el) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!(document.activeElement as HTMLElement)?.closest('[data-hit]')) return; e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1); } if (e.key === 'Escape') input.current?.focus(); };
    el.addEventListener('keydown', onKey); return () => el.removeEventListener('keydown', onKey);
  });
  const showRecent = focus && !text && recent.length > 0;

  return (
    <Page width={960} bare>
      <View style={{ paddingHorizontal: isMobile ? 12 : 0, position: 'sticky' as any, top: 0, zIndex: 12, paddingBottom: 10 }}>
        <Backdrop />
        <SearchBox big inputRef={input} label="Search INFLIQ" placeholder="Search people, posts, #hashtags, communities" value={text} onChange={setText}
          onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 180)} onSubmitEditing={() => remember(text)} onKey={(k, e) => { if (k === 'ArrowDown') { e.preventDefault(); step(1); } if (k === 'Escape') setText(''); }} />
      </View>
      <View ref={list}>
        {showRecent ? <Recent items={recent} onPick={(s) => { setText(s); input.current?.focus(); }} onRemove={(s) => { save(recent.filter((x) => x !== s)); input.current?.focus(); }} onClear={() => save([])} /> : null}
        {q ? <Results q={q} tab={tab} setTab={(t) => router.setParams({ tab: t === 'top' ? undefined : t } as any)} onOpen={() => remember(q)} /> : <Discover />}
      </View>
    </Page>
  );
}
const Backdrop = () => { const { c } = useTheme(); return <View style={{ position: 'absolute', left: 0, right: 0, top: -12, bottom: 0, backgroundColor: c.bg }} />; };

function Recent({ items, onPick, onRemove, onClear }: { items: string[]; onPick: (s: string) => void; onRemove: (s: string) => void; onClear: () => void }) {
  const { c } = useTheme(); const { isMobile } = useLayout();
  return (
    <Card pad={8} style={{ marginBottom: 18, marginHorizontal: isMobile ? 12 : 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 4 }}><T size={14} weight="bold" style={{ flex: 1 }}>Recent</T><Tap onPress={onClear} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 }}><T size={13.5} weight="semibold" tone="primary">Clear all</T></Tap></View>
      {items.map((s) => (
        <View key={s} {...({ dataSet: { hit: '' } } as any)} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Tap onPress={() => onPick(s)} style={{ flex: 1, minWidth: 0, flexDirection: 'row', gap: 12, alignItems: 'center', height: 44, paddingHorizontal: 10, borderRadius: 12 }}><History size={17} color={c.muted} /><T numberOfLines={1}>{s}</T></Tap>
          <IconButton size={36} label={`Remove ${s} from recent searches`} onPress={() => onRemove(s)} icon={<X size={16} color={c.muted} />} />
        </View>
      ))}
    </Card>
  );
}

function Discover() {
  const { isMobile } = useLayout(); const [filter, setFilter] = useState('all'); const [seen, setSeen] = useState<string[]>([]);
  const isFeed = filter === 'verified' || filter === 'ghost_note'; const category = isFeed || filter === 'all' ? undefined : filter.slice(4);
  const f = useOffsetList(['feed', 'explore', filter], (p) => api.feed.explore(isFeed ? (filter as 'verified' | 'ghost_note') : 'all', { ...p, category }).then((r) => ({ items: r.posts, hasMore: r.hasMore })), { limit: 24 });
  const cats = useMemo(() => [...new Set([...seen, ...f.items.map((p) => p.category?.trim()).filter((x): x is string => !!x)])], [seen, f.items]);
  useEffect(() => { if (cats.length !== seen.length) setSeen(cats); }, [cats, seen]);
  const pad = isMobile ? 12 : 0;
  const chips = [{ k: 'all', l: 'For you' }, { k: 'verified', l: 'Verified' }, { k: 'ghost_note', l: 'Ghost notes' }, ...cats.map((x) => ({ k: `cat:${x}`, l: x[0].toUpperCase() + x.slice(1) }))];
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: pad, paddingBottom: 16, paddingTop: 4 }}>{chips.map((x) => <Chip key={x.k} label={x.l} active={filter === x.k} onPress={() => setFilter(x.k)} />)}</ScrollView>
      <Suggested />
      {f.isPending ? <MosaicSkeleton /> : f.isError && !f.items.length ? <ErrorState error={f.error} onRetry={() => void f.refetch()} /> : f.items.length ? <Mosaic posts={f.items} />
        : <Empty icon={Compass} title="Nothing here yet" body={filter === 'verified' ? 'Posts from verified people will appear here.' : filter === 'ghost_note' ? 'Anonymous ghost notes will appear here.' : 'New posts from around the world will appear here.'} action={filter !== 'all' ? { label: 'Show everything', onPress: () => setFilter('all') } : undefined} />}
      <LoadMore enabled={f.hasNextPage} loading={f.isFetchingNextPage} onReach={() => void f.fetchNextPage()} />
    </View>
  );
}

function Suggested() {
  const authed = useAuth((s) => s.status === 'authed'); const { isMobile } = useLayout();
  const { data } = useQuery({ queryKey: ['suggestions'], queryFn: api.social.suggestions, enabled: authed });
  if (!data?.suggestions.length) return null;
  return (
    <View style={{ marginBottom: 22 }}>
      <T size={17} weight="bold" role="heading" aria-level={2} style={{ paddingHorizontal: isMobile ? 12 : 0, marginBottom: 10 }}>Suggested for you</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: isMobile ? 12 : 0 }}>
        {data.suggestions.map((u) => (
          <Card key={u.id} style={{ width: 168, alignItems: 'center', gap: 8 }}>
            <Avatar user={u} size={68} link />
            <View style={{ alignItems: 'center', width: '100%' }}><Username user={u} /><T size={12.5} tone="secondary" numberOfLines={1}>{u.followersCount ? plural(u.followersCount, 'follower') : u.name}</T></View>
            <FollowButton userId={u.id} username={u.username} />
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

function Results({ q, tab, setTab, onOpen }: { q: string; tab: Tab; setTab: (t: Tab) => void; onOpen: () => void }) {
  const { isMobile } = useLayout(); const { c } = useTheme(); const box = useRef<any>(null);
  const term = q.replace(/^#/, ''); const type = ({ top: 'all', people: 'users', posts: 'posts', communities: 'communities', tags: 'all' } as const)[tab];
  const r = useQuery({ queryKey: ['search', term.toLowerCase(), type], queryFn: ({ signal }) => api.search(term, type, signal), enabled: !!term, placeholderData: keepPreviousData });
  const trending = useQuery({ queryKey: ['hashtags', 'trending'], queryFn: api.hashtags.trending });
  const open = useRef(onOpen); open.current = onOpen;
  useEffect(() => {
    const el = box.current as HTMLElement; const fn = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('a, [data-hit]')) open.current(); };
    el.addEventListener('click', fn, true); return () => el.removeEventListener('click', fn, true);
  }, []);
  const low = term.toLowerCase(); const slug = low.replace(/[^\p{L}\p{N}_]/gu, '');
  const tags = useMemo(() => {
    const m = new Map((trending.data?.hashtags ?? []).filter((h) => h.tag.includes(slug)).map((h) => [h.tag, h]));
    const extra = [...new Set((r.data?.posts ?? []).flatMap((p) => p.hashtags ?? []).map((t) => t.replace(/^#/, '').toLowerCase()))].filter((t) => slug && t.includes(slug) && !m.has(t));
    return { known: [...m.values()], extra };
  }, [trending.data, r.data, slug]);
  const users = r.data?.users ?? [], posts = r.data?.posts ?? [], groups = r.data?.communities ?? [];
  const top = tab === 'top'; const hitProps = { dataSet: { hit: '' } } as any;
  const none = <Empty icon={SearchX} title={`No results for "${q}"`} body="Check the spelling, or try a shorter word." />;
  const people = (n?: number) => users.slice(0, n).map((u) => <View key={u.id} {...hitProps}><UserRow user={u} right={<FollowButton userId={u.id} username={u.username} />} /></View>);
  const section = (title: string, to: Tab, more: boolean, body: React.ReactNode) => <View><SectionTitle right={more ? <Tap onPress={() => setTab(to)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}><T size={13.5} weight="semibold" tone="primary">See all</T></Tap> : undefined}>{title}</SectionTitle>{body}</View>;
  const communities = (n?: number) => <View style={{ gap: 8 }}>{groups.slice(0, n).map((g) => <View key={g.id} {...hitProps}><CommunityRow community={g} /></View>)}</View>;
  const grid = (n?: number) => <PostGrid posts={posts.slice(0, n)} columns={3} gap={isMobile ? 2 : 6} />;
  const tagList = (n?: number) => (
    <Card pad={0}>
      {tags.known.slice(0, n).map((h) => <View key={h.tag} {...hitProps}><HashtagRow h={h} /></View>)}
      {(slug && !tags.known.some((h) => h.tag === slug) ? [slug, ...tags.extra.filter((t) => t !== slug)] : tags.extra).slice(0, n).map((t) => (
        <View key={t} {...hitProps}><Tap href={tagHref(t)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16 }}><View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><T size={20} weight="bold" tone="primary">#</T></View><T weight="semibold" numberOfLines={1} style={{ flex: 1 }}>#{t}</T><ArrowUpRight size={18} color={c.muted} /></Tap></View>
      ))}
    </Card>
  );
  const body = () => {
    if (!term) return <Empty icon={SearchX} title="Type a hashtag" body="Add a word after # to search for it." />;
    if (r.isPending) return tab === 'posts' ? <View style={{ marginTop: 16 }}><GridSkeleton /></View> : <View aria-busy style={{ gap: 18, marginTop: 20 }}>{Array.from({ length: 6 }, (_, i) => <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Skeleton w={44} h={44} r={44} /><View style={{ flex: 1, gap: 8 }}><Skeleton w="40%" /><Skeleton w="25%" h={11} /></View></View>)}</View>;
    if (r.isError && !r.data) return <ErrorState error={r.error} onRetry={() => void r.refetch()} />;
    if (tab === 'people') return users.length ? <View style={{ marginTop: 12 }}>{people()}</View> : none;
    if (tab === 'posts') return posts.length ? <View style={{ marginTop: 16, marginHorizontal: isMobile ? -12 : 0 }}>{grid()}</View> : none;
    if (tab === 'communities') return groups.length ? <View style={{ marginTop: 16 }}>{communities()}</View> : none;
    if (tab === 'tags') return slug ? <View style={{ marginTop: 16 }}>{tagList()}</View> : none;
    if (!users.length && !posts.length && !groups.length && !tags.known.length) return none;
    return (<>
      {users.length ? section('People', 'people', users.length > 5, people(5)) : null}
      {tags.known.length || tags.extra.length ? section('Hashtags', 'tags', tags.known.length + tags.extra.length > 3, tagList(3)) : null}
      {groups.length ? section('Communities', 'communities', groups.length > 3, communities(3)) : null}
      {posts.length ? section('Posts', 'posts', posts.length > 9, grid(9)) : null}
    </>);
  };
  return (
    <View ref={box} style={{ paddingHorizontal: isMobile ? 12 : 0 }}>
      {isMobile ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}><View style={{ flex: 1 }}><Tabs tabs={TABS} value={tab} onChange={setTab} /></View></ScrollView> : <Tabs tabs={TABS} value={tab} onChange={setTab} />}
      <View aria-live="polite" style={{ opacity: r.isPlaceholderData ? 0.55 : 1 }}>{top && r.isError && r.data ? <ErrorState error={r.error} onRetry={() => void r.refetch()} /> : null}{body()}</View>
    </View>
  );
}
