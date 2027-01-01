import React, { useEffect } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Hash, Share2 } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import { plural } from '@/lib/format';
import { gradients, useLayout, useTheme } from '@/theme';
import { Empty, ErrorState, GridSkeleton, IconButton, LoadMore, Page, PostGrid, T } from '@/ui';
import { HashtagFollow } from './hashtags';
import { shareLink } from '@/lib/share';

export default function HashtagScreen() {
  const raw = useLocalSearchParams<{ tag: string }>().tag ?? ''; const tag = raw.replace(/^#/, '').trim().toLowerCase();
  const { c } = useTheme(); const { isMobile } = useLayout(); const router = useRouter();
  const f = useOffsetList(['feed', 'hashtag', tag], (p) => api.hashtags.posts(tag, p).then((r) => ({ items: r.posts, hasMore: (r as { hasMore?: boolean }).hasMore, isFollowing: r.isFollowing })), { limit: 18, enabled: !!tag });
  const following = !!(f.data?.pages[0] as { isFollowing?: boolean } | undefined)?.isFollowing;
  useEffect(() => { document.title = `#${tag} · INFLIQ`; }, [tag]);
  return (
    <Page width={935} bare>
      <View style={{ paddingHorizontal: isMobile ? 16 : 0, marginBottom: 20, gap: 18 }}>
        <View style={{ flexDirection: 'row' }}>
          <IconButton label="Go back" bg={c.elevated} onPress={() => (router.canGoBack() ? router.back() : router.replace('/explore' as any))} icon={<ArrowLeft size={19} color={c.text} />} /><View style={{ flex: 1 }} />
          <IconButton label="Share this hashtag" bg={c.elevated} onPress={() => void shareLink(`/hashtag/${encodeURIComponent(tag)}`, `#${tag}`)} icon={<Share2 size={18} color={c.text} />} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: isMobile ? 14 : 22 }}>
          <LinearGradient colors={gradients.violet} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: isMobile ? 76 : 112, height: isMobile ? 76 : 112, borderRadius: isMobile ? 24 : 34, alignItems: 'center', justifyContent: 'center' }}><Hash size={isMobile ? 36 : 54} color="#fff" strokeWidth={2.4} /></LinearGradient>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <T size={isMobile ? 23 : 32} weight="bold" role="heading" aria-level={1} numberOfLines={2} style={{ overflowWrap: 'anywhere' } as any}>#{tag}</T>
            <T tone="secondary">{f.isPending ? 'Loading posts' : f.hasNextPage ? `${f.items.length}+ posts` : plural(f.items.length, 'post')}</T>
            {!isMobile && !f.isPending ? <View style={{ marginTop: 8 }}><HashtagFollow size="md" tag={tag} on={following} /></View> : null}
          </View>
          {isMobile && !f.isPending ? <HashtagFollow tag={tag} on={following} /> : null}
        </View>
      </View>
      {f.isPending ? <GridSkeleton /> : f.isError && !f.items.length ? <ErrorState error={f.error} onRetry={() => void f.refetch()} />
        : f.items.length ? <PostGrid posts={f.items} columns={3} gap={isMobile ? 2 : 6} /> : <Empty icon={Hash} title={`No posts with #${tag} yet`} body="Add this hashtag to a caption and your post will show up here." action={{ label: 'Explore posts', onPress: () => router.push('/explore' as any) }} />}
      <LoadMore enabled={f.hasNextPage} loading={f.isFetchingNextPage} onReach={() => void f.fetchNextPage()} />
    </Page>
  );
}
