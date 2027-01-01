import React, { Suspense, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownWideNarrow, Bookmark, Plus, SearchX, Users } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import type { Community } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { useLayout, useTheme } from '@/theme';
import { Button, Chip, Empty, ErrorState, LoadMore, MenuDialog, Page, Tabs, Tap, T } from '@/ui';
import { SearchBox, useDebounced } from '../explore/SearchBox';
import { CommunityCard, CommunityCardSkeleton } from './parts';

const CommunityForm = lazy(() => import('./CommunityForm'));
type Tab = 'discover' | 'joined' | 'saved';
const SORTS = { popular: 'Most popular', newest: 'Newest', name: 'Name A to Z' } as const;

export default function CommunitiesScreen() {
  const params = useLocalSearchParams<{ tab?: string }>(); const router = useRouter(); const gate = useGate(); const { isMobile } = useLayout();
  const tab: Tab = params.tab === 'joined' || params.tab === 'saved' ? params.tab : 'discover'; const [open, setOpen] = useState(false);
  const create = () => gate('create a community', () => setOpen(true));
  return (
    <Page title="Communities" subtitle={isMobile ? undefined : 'Find your people, wherever they are'} width={1080} right={<Button title={isMobile ? 'Create' : 'Create community'} icon={Plus} size={isMobile ? 'sm' : 'md'} onPress={create} />}>
      <Tabs tabs={[{ key: 'discover', label: 'Discover' }, { key: 'joined', label: 'Joined' }, { key: 'saved', label: 'Saved' }]} value={tab} center={!isMobile} onChange={(t) => router.setParams({ tab: t === 'discover' ? undefined : t } as any)} />
      <View style={{ height: 18 }} />
      {tab === 'discover' ? <Discover onCreate={create} /> : <Mine key={tab} kind={tab} />}
      {open ? <Suspense fallback={null}><CommunityForm onClose={() => setOpen(false)} onDone={(c) => router.push(`/communities/${c.id}` as any)} /></Suspense> : null}
    </Page>
  );
}
const Grid = ({ items, loading }: { items?: Community[]; loading?: boolean }) => <View aria-busy={loading} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16 } as any}>{loading ? Array.from({ length: 6 }, (_, i) => <CommunityCardSkeleton key={i} />) : items?.map((c) => <CommunityCard key={c.id} community={c} />)}</View>;

function Discover({ onCreate }: { onCreate: () => void }) {
  const { c } = useTheme(); const { isMobile } = useLayout();
  const [text, setText] = useState(''); const q = useDebounced(text.trim()); const [category, setCategory] = useState(''); const [sort, setSort] = useState<keyof typeof SORTS>('popular'); const [menu, setMenu] = useState(false);
  const filters = useQuery({ queryKey: ['communities', 'filters'], queryFn: api.communities.filters });
  const f = useOffsetList(['communities', 'list', q, category, sort], (p) => api.communities.list({ ...p, q, category, sort }).then((r) => ({ items: r.communities, hasMore: (r as { hasMore?: boolean }).hasMore })), { limit: 18 });
  const cats = filters.data?.categories ?? [];
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <SearchBox label="Search communities" placeholder="Search communities" value={text} onChange={setText} style={{ flex: 1 }} />
        <Tap onPress={() => setMenu(true)} aria-label={`Sort: ${SORTS[sort]}`} style={{ height: 46, borderRadius: 23, paddingHorizontal: 16, backgroundColor: c.elevated, flexDirection: 'row', alignItems: 'center', gap: 8 }}><ArrowDownWideNarrow size={18} color={c.text} />{isMobile ? null : <T size={14} weight="medium">{SORTS[sort]}</T>}</Tap>
      </View>
      {cats.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip label="All" active={!category} onPress={() => setCategory('')} />{cats.map((x) => <Chip key={x.name} label={`${x.name} (${x.count})`} active={category === x.name} onPress={() => setCategory(category === x.name ? '' : x.name)} />)}</ScrollView> : null}
      {f.isPending ? <Grid loading /> : f.isError && !f.items.length ? <ErrorState error={f.error} onRetry={() => void f.refetch()} /> : f.items.length ? <Grid items={f.items} />
        : q || category ? <Empty icon={SearchX} title="No communities match" body="Try another word or clear the filters." action={{ label: 'Clear filters', onPress: () => { setText(''); setCategory(''); } }} /> : <Empty icon={Users} title="No communities yet" body="Start the first one and invite people who care about the same things." action={{ label: 'Create community', onPress: onCreate }} />}
      <LoadMore enabled={f.hasNextPage} loading={f.isFetchingNextPage} onReach={() => void f.fetchNextPage()} />
      <MenuDialog open={menu} onClose={() => setMenu(false)} items={(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => ({ label: SORTS[k], onPress: () => setSort(k) }))} />
    </View>
  );
}

function Mine({ kind }: { kind: 'joined' | 'saved' }) {
  const status = useAuth((s) => s.status); const router = useRouter(); const joined = kind === 'joined';
  const f = useQuery({ queryKey: ['communities', joined ? 'mine' : 'saved'], queryFn: joined ? api.communities.mine : api.communities.bookmarked, enabled: status === 'authed' });
  if (status === 'guest') return <Empty icon={joined ? Users : Bookmark} title={joined ? 'See the communities you joined' : 'See the communities you saved'} body="Log in to keep your communities in one place." action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} />;
  if (f.isPending) return <Grid loading />;
  if (f.isError && !f.data) return <ErrorState error={f.error} onRetry={() => void f.refetch()} />;
  const items = (f.data?.communities ?? []).filter((c) => (joined ? c.isMember !== false : c.isBookmarked !== false));
  return items.length ? <Grid items={items} /> : <Empty icon={joined ? Users : Bookmark} title={joined ? 'You have not joined a community yet' : 'No saved communities'} body={joined ? 'Join one to see its posts and meet its members.' : 'Tap the bookmark on a community to find it here later.'} action={{ label: 'Discover communities', onPress: () => router.setParams({ tab: undefined } as any) }} />;
}
