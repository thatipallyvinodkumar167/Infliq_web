import React, { Suspense, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { BadgeCheck, Globe as GlobeIcon, LayoutGrid } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import { useLayout, useTheme } from '@/theme';
import { Chip, Empty, ErrorState, GridSkeleton, LoadMore, mediaThumb, postHref, PostGrid, Skeleton, T } from '@/ui';
import { postRow, toPlaces } from './geo';
import type { GlobeFocus } from './Globe';
import { ItemRow, PlaceCard } from './PlaceCard';

const Globe = lazy(() => import('./Globe'));
export default function VerifiedPulse() {
  const { c } = useTheme(); const { isMobile, isDesktop } = useLayout(); const router = useRouter(); const [view, setView] = useState<'globe' | 'grid' | null>(null); const [selected, setSelected] = useState<string | null>(null); const [focus, setFocus] = useState<GlobeFocus | null>(null);
  const f = useOffsetList(['feed', 'verified'], (p) => api.feed.verified(p).then((r) => ({ items: r.posts, hasMore: r.hasMore })), { limit: 24 });
  const places = useMemo(() => toPlaces(f.items.map((p) => postRow(p, mediaThumb(p), postHref(p)))), [f.items]);
  const mode = places.length ? view ?? 'globe' : 'grid'; const place = places.find((p) => p.key === selected);
  const select = (k: string | null) => { setSelected(k); const p = places.find((x) => x.key === k); if (p) setFocus({ lat: p.lat, lng: p.lng, zoom: 2.4, key: `${p.key}${Date.now()}` }); };
  const icon = (I: typeof GlobeIcon, on: boolean) => <I size={16} color={on ? c.onPrimary : c.text} />;
  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 240 }}><T size={isMobile ? 25 : 34} weight="bold" role="heading" aria-level={1}>Verified voices</T><T tone="secondary">Posts from people INFLIQ has confirmed are who they say they are.</T></View>
        {places.length ? <View style={{ flexDirection: 'row', gap: 8 }}><Chip label="Globe" active={mode === 'globe'} icon={icon(GlobeIcon, mode === 'globe')} onPress={() => setView('globe')} /><Chip label="Grid" active={mode === 'grid'} icon={icon(LayoutGrid, mode === 'grid')} onPress={() => setView('grid')} /></View> : null}
      </View>
      {f.isPending ? <GridSkeleton columns={isMobile ? 3 : 4} count={12} /> : f.isError && !f.items.length ? <ErrorState error={f.error} onRetry={() => void f.refetch()} />
        : !f.items.length ? <Empty icon={BadgeCheck} title="No verified posts yet" body="When verified people share something, it appears here and on the globe." action={{ label: 'Explore all posts', onPress: () => router.push('/explore' as any) }} />
        : mode === 'globe' ? (
          <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: 24 }}>
            <View style={{ flex: isDesktop ? 1 : undefined, minWidth: 0 }}><Suspense fallback={<Skeleton h={isMobile ? 390 : 600} r={24} />}><Globe places={places} focus={focus} selected={selected} onSelect={select} height={isMobile ? 390 : 600} renderCard={(p) => <PlaceCard place={p} />} /></Suspense></View>
            <View style={{ width: isDesktop ? 360 : '100%', gap: 4 }}><T size={16} weight="bold">{place ? place.name : 'On the globe'}</T>{(place ? [place] : places).flatMap((p) => p.items.map((i) => <ItemRow key={i.id} item={i} place={place ? undefined : p.name} />))}</View>
          </View>
        ) : <PostGrid posts={f.items} columns={isMobile ? 3 : 4} gap={isMobile ? 2 : 6} />}
      <LoadMore enabled={f.hasNextPage} loading={f.isFetchingNextPage} onReach={() => void f.fetchNextPage()} />
    </View>
  );
}
