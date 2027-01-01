import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, Clapperboard, Search, SearchX, X } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import type { VisionVideo } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { useOverlays } from '@/shell/nav';
import { font, useLayout, useTheme } from '@/theme';
import { Chip, Empty, ErrorState, IconButton, LoadMore, Page, SectionTitle, T, Tap } from '@/ui';
import { MediaTabs } from '@/video/MediaTabs';
import { CATEGORIES, isPlayable, watchedPart } from './data';
import { CardSkeleton, VisionCard } from './VisionCard';

type Sort = 'newest' | 'most_viewed';
const SORTS: { key: Sort; label: string }[] = [{ key: 'newest', label: 'Newest' }, { key: 'most_viewed', label: 'Most viewed' }];

export default function VisionScreen() {
  const { c } = useTheme(); const router = useRouter(); const { isMobile } = useLayout();
  const gate = useGate(); const setCreate = useOverlays((s) => s.setCreate);
  const authed = useAuth((s) => s.status === 'authed');
  // Filters live in the URL, so Back from a video returns to the same list.
  const params = useLocalSearchParams<{ q?: string; category?: string; sort?: string }>();
  const q = params.q ?? ''; const category = params.category ?? ''; const sort: Sort = params.sort === 'most_viewed' ? 'most_viewed' : 'newest';
  const set = (p: Partial<Record<'q' | 'category' | 'sort', string>>) => router.setParams(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v || undefined])) as any);
  const filtered = !!(q || category);

  useEffect(() => { document.title = 'Vision · INFLIQ'; }, []);

  const list = useOffsetList<VisionVideo>(['vision', 'list', { q, category, sort }], (p) => api.vision.list({ ...p, q: q || undefined, category: category || undefined, sort }).then((r) => ({ items: r.videos, hasMore: (r as { hasMore?: boolean }).hasMore })), { limit: 12 });
  const videos = list.items.filter(isPlayable);
  const resume = useQuery({ queryKey: ['vision', 'continue'], queryFn: api.vision.continueWatching, enabled: authed, staleTime: 0 });
  const unfinished = (resume.data?.videos ?? []).filter((v) => isPlayable(v) && (watchedPart(v) ?? 0) < 0.95);

  const known = useRef(new Map(CATEGORIES.map((x) => [x.toLowerCase(), x])));
  const chips = useMemo(() => {
    for (const x of [category, ...list.items.map((v) => v.category)]) { const k = x?.trim(); if (k && !known.current.has(k.toLowerCase())) known.current.set(k.toLowerCase(), k); }
    return [...known.current.values()];
  }, [list.data, category]); // eslint-disable-line react-hooks/exhaustive-deps

  const search = <SearchBox value={q} onChange={(v) => set({ q: v })} />;
  return (
    <Page width={1640}>
      {isMobile ? <View style={{ gap: 12, marginBottom: 14 }}><MediaTabs value="vision" />{search}</View> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 24, marginBottom: 20 }}>
          <View style={{ flex: 1, minWidth: 0 }}><T size={26} weight="bold" role="heading" aria-level={1}>Vision</T><T size={14} tone="secondary" numberOfLines={1}>Long-form video from INFLIQ creators</T></View>
          <View style={{ flex: 1, maxWidth: 440 }}>{search}</View>
        </View>
      )}
      <View style={{ flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'stretch' : 'center', gap: isMobile ? 12 : 20, marginBottom: 24 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: isMobile ? 0 : 1, flexShrink: 1, marginHorizontal: isMobile ? -16 : 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: isMobile ? 16 : 0 }}>
          <Chip label="All" active={!category} onPress={() => set({ category: '' })} />
          {chips.map((x) => { const on = x.toLowerCase() === category.toLowerCase(); return <Chip key={x} label={x} active={on} onPress={() => set({ category: on ? '' : x })} />; })}
        </ScrollView>
        <View role="radiogroup" aria-label="Sort by" style={{ flexDirection: 'row', alignSelf: isMobile ? 'flex-start' : 'center', padding: 3, borderRadius: 12, backgroundColor: c.elevated }}>
          {SORTS.map((s) => <Tap key={s.key} role="radio" aria-checked={sort === s.key} hover={false} onPress={() => set({ sort: s.key === 'newest' ? '' : s.key })} style={[{ height: 32, paddingHorizontal: 14, borderRadius: 9, justifyContent: 'center' }, sort === s.key && ({ backgroundColor: c.card, boxShadow: `0 1px 3px ${c.shadow}` } as any)]}><T size={13.5} weight={sort === s.key ? 'semibold' : 'medium'} tone={sort === s.key ? 'default' : 'secondary'}>{s.label}</T></Tap>)}
        </View>
      </View>

      {!filtered && unfinished.length ? <Continue videos={unfinished} /> : null}
      {!filtered && unfinished.length ? <SectionTitle>{sort === 'newest' ? 'Latest videos' : 'Most viewed'}</SectionTitle> : null}

      {list.isError && !list.items.length ? <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        : list.isPending ? <Grid aria-busy>{Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)}</Grid>
        : videos.length ? <Grid>{videos.map((v, i) => <VisionCard key={v.id} video={v} eager={i < 4} />)}</Grid>
        : list.hasNextPage ? null
        : filtered ? <Empty icon={SearchX} title={q ? `No videos match "${q}"` : `No ${category} videos yet`} body="Try another search or category." action={{ label: 'Show all videos', onPress: () => set({ q: '', category: '' }) }} />
        : <Empty icon={Clapperboard} title="No videos yet" body="Long-form videos will appear here once creators publish them." action={{ label: 'Upload a video', onPress: () => gate('upload a video', () => setCreate(true)) }} />}
      {list.isFetchNextPageError ? <ErrorState error={list.error} onRetry={() => void list.fetchNextPage()} /> : <LoadMore enabled={list.hasNextPage} loading={list.isFetchingNextPage} onReach={() => void list.fetchNextPage()} />}
    </Page>
  );
}

const Grid = ({ children, ...p }: { children: React.ReactNode; 'aria-busy'?: boolean }) => <View {...p} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))', columnGap: 20, rowGap: 32 } as any}>{children}</View>;

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { c } = useTheme();
  const [text, setText] = useState(value); const [focus, setFocus] = useState(false);
  const sent = useRef(value); const send = useRef(onChange); send.current = onChange;
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(value); } }, [value]);
  const commit = (v: string) => { const t = v.trim(); if (t !== sent.current) { sent.current = t; send.current(t); } };
  useEffect(() => { const t = setTimeout(() => commit(text), 350); return () => clearTimeout(t); }, [text]);
  return (
    <View role={'search' as any} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, borderRadius: 14, paddingLeft: 14, paddingRight: 5, backgroundColor: c.elevated, borderWidth: 1, borderColor: focus ? c.primaryText : 'transparent' }, focus && ({ boxShadow: `0 0 0 3px ${c.primarySoft}` } as any)]}>
      <Search size={18} color={c.muted} />
      <TextInput aria-label="Search videos" placeholder="Search videos" placeholderTextColor={c.muted} value={text} onChangeText={setText} onSubmitEditing={() => commit(text)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={{ flex: 1, minWidth: 0, height: 44, color: c.text, fontFamily: font.regular, fontSize: 16, outlineStyle: 'none' } as any} />
      {text ? <IconButton label="Clear search" size={34} onPress={() => { setText(''); commit(''); }} icon={<X size={17} color={c.text2} />} /> : null}
    </View>
  );
}

function Continue({ videos }: { videos: VisionVideo[] }) {
  const { c } = useTheme(); const { isMobile } = useLayout();
  const rail = useRef<React.ComponentRef<typeof ScrollView>>(null); const x = useRef(0); const [edge, setEdge] = useState({ start: true, end: true });
  const size = useRef({ view: 0, content: 0 });
  const measure = () => { const s = size.current; const n = { start: x.current < 8, end: x.current + s.view > s.content - 8 }; setEdge((e) => (e.start === n.start && e.end === n.end ? e : n)); };
  const move = (d: number) => rail.current?.scrollTo({ x: Math.max(0, x.current + d * size.current.view * 0.85), animated: true });
  return (
    <View style={{ marginTop: -20, marginBottom: 12 }}>
      <SectionTitle right={!isMobile && !(edge.start && edge.end) ? <View style={{ flexDirection: 'row', gap: 6 }}>
        <IconButton label="Scroll back" size={34} bg={c.elevated} disabled={edge.start} onPress={() => move(-1)} icon={<ChevronLeft size={18} color={c.text} />} />
        <IconButton label="Scroll forward" size={34} bg={c.elevated} disabled={edge.end} onPress={() => move(1)} icon={<ChevronRight size={18} color={c.text} />} />
      </View> : undefined}>Continue watching</SectionTitle>
      <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={64} onScroll={(e) => { x.current = e.nativeEvent.contentOffset.x; measure(); }} onLayout={(e) => { size.current.view = e.nativeEvent.layout.width; measure(); }} onContentSizeChange={(w) => { size.current.content = w; measure(); }}
        style={{ marginHorizontal: isMobile ? -16 : 0 }} contentContainerStyle={{ gap: 16, paddingHorizontal: isMobile ? 16 : 0 }}>
        {videos.map((v) => <View key={v.id} style={{ width: isMobile ? 250 : 290 }}><VisionCard video={v} /></View>)}
      </ScrollView>
    </View>
  );
}
