import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Hash } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import type { Hashtag } from '@/api/types';
import { plural } from '@/lib/format';
import { gradients, useLayout } from '@/theme';
import { Card, Empty, ErrorState, SectionTitle, Skeleton, T, Tap } from '@/ui';
import { HashtagRow, tagHref } from '../explore/hashtags';

export default function HashtagPulse() {
  const { isMobile } = useLayout(); const router = useRouter(); const f = useQuery({ queryKey: ['hashtags', 'trending'], queryFn: api.hashtags.trending }); const tags = f.data?.hashtags ?? [];
  return (
    <View style={{ maxWidth: 880, width: '100%', alignSelf: 'center' }}>
      <T size={isMobile ? 25 : 34} weight="bold" role="heading" aria-level={1} style={{ marginBottom: 18 }}>Hot right now</T>
      {f.isPending ? <View aria-busy style={{ gap: 14 }}><View style={{ flexDirection: isMobile ? 'column' : 'row', gap: 14 }}><View style={{ flex: isMobile ? undefined : 1 }}><Skeleton h={180} r={24} /></View><View style={{ flex: isMobile ? undefined : 1 }}><Skeleton h={180} r={24} /></View></View>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={60} r={14} />)}</View>
        : f.isError && !f.data ? <ErrorState error={f.error} onRetry={() => void f.refetch()} />
        : !tags.length ? <Empty icon={Hash} title="No hashtags are trending yet" body="Add a hashtag to your next post. The most used ones rise to the top here." action={{ label: 'Explore posts', onPress: () => router.push('/explore' as any) }} />
        : (<>
          <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: 14 }}>{tags.slice(0, 2).map((h, i) => <TopCard key={h.tag} h={h} i={i} grow={!isMobile} />)}</View>
          {tags.length > 2 ? <><SectionTitle>Trending hashtags</SectionTitle><Card pad={0} style={{ overflow: 'hidden' }}>{tags.slice(2).map((h, i) => <HashtagRow key={h.tag} h={h} rank={i + 3} last={i === tags.length - 3} />)}</Card></> : null}
        </>)}
    </View>
  );
}
function TopCard({ h, i, grow }: { h: Hashtag; i: number; grow: boolean }) {
  return (
    <Tap href={tagHref(h.tag)} hover={false} aria-label={`Open #${h.tag}, ${plural(h.postsCount, 'post')}`} style={{ flex: grow ? 1 : undefined, borderRadius: 24, overflow: 'hidden' }}>
      {(s) => (
        <LinearGradient colors={i ? gradients.coral : gradients.violet} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 184, padding: 22, justifyContent: 'space-between' }}>
          <T size={210} lh={210} weight="extrabold" color="rgba(255,255,255,0.14)" aria-hidden style={{ position: 'absolute', right: -6, top: -34, transform: [{ rotate: s.hovered ? '14deg' : '8deg' }], transitionProperty: 'transform', transitionDuration: '300ms' } as any}>#</T>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><View style={{ borderRadius: 16, height: 32, paddingHorizontal: 13, justifyContent: 'center', backgroundColor: 'rgba(8,8,20,0.28)' }}><T size={13} weight="bold" color="#fff">Trending number {i + 1}</T></View><ArrowUpRight size={24} color="#fff" /></View>
          <View><T size={29} weight="bold" color="#fff" numberOfLines={1}>#{h.tag}</T><T size={15} weight="semibold" color="#fff">{plural(h.postsCount, 'post')}</T></View>
        </LinearGradient>
      )}
    </Tap>
  );
}
