import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bookmark, Camera, Clapperboard, Play, Tag } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import type { Post, VisionVideo } from '@/api/types';
import { compact, duration, timeAgo } from '@/lib/format';
import { useOverlays } from '@/shell/nav';
import { useLayout } from '@/theme';
import { Empty, ErrorState, GridSkeleton, Img, LoadMore, PostGrid, Skeleton, T, Tap } from '@/ui';
import { CHUNK, useAuthorPosts, useGappyPosts } from './lib';

type List<I> = { items: I[]; isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown; hasNextPage: boolean; isFetchingNextPage: boolean; isFetchNextPageError: boolean; fetchNextPage: () => unknown };
/** Loading, error, empty and "more" states shared by every grid. */
export function ListStates<I>({ list, skeleton, empty, children }: { list: List<I>; skeleton: React.ReactNode; empty: React.ReactNode; children: React.ReactNode }) {
  if (list.isPending) return <>{skeleton}</>;
  if (list.isError && !list.items.length) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  return (<>
    {list.items.length ? children : list.hasNextPage ? null : empty}
    {list.isFetchNextPageError ? <ErrorState error={list.error} onRetry={() => void list.fetchNextPage()} /> : <LoadMore enabled={list.hasNextPage} loading={list.isFetchingNextPage} onReach={() => void list.fetchNextPage()} />}
  </>);
}
type AuthorList = ReturnType<typeof useAuthorPosts>;
type P = { isOwn: boolean; name: string };

export function PostsTab({ list, isOwn, name }: P & { list: AuthorList }) {
  const create = useOverlays((s) => s.setCreate);
  return (
    <ListStates list={list} skeleton={<GridSkeleton />} empty={<Empty icon={Camera} title="No posts yet" body={isOwn ? 'Photos and videos you share appear here.' : `When @${name} shares a post, it appears here.`} action={isOwn ? { label: 'Create a post', onPress: () => create(true) } : undefined} />}>
      <PostGrid posts={list.items} />
    </ListStates>
  );
}
export function ShortsTab({ list, isOwn, name }: P & { list: AuthorList }) {
  const { isMobile } = useLayout(); const cols = isMobile ? 3 : 4; const create = useOverlays((s) => s.setCreate);
  return (
    <ListStates list={list} skeleton={<GridSkeleton count={8} columns={cols} ratio={9 / 16} />} empty={<Empty icon={Play} title="No Shorts yet" body={isOwn ? 'Vertical videos you share appear here.' : `@${name} has not shared any Shorts.`} action={isOwn ? { label: 'Create a Short', onPress: () => create(true) } : undefined} />}>
      <PostGrid posts={list.items} columns={cols} ratio={9 / 16} />
    </ListStates>
  );
}
export function TaggedTab({ userId, isOwn, name }: P & { userId: string }) {
  const list = useOffsetList<Post>(['feed', 'tagged', userId], async (p) => { const r = await api.users.tagged(userId, p); return { items: r.posts, hasMore: (r as { hasMore?: boolean }).hasMore }; }, { limit: CHUNK });
  return <ListStates list={list} skeleton={<GridSkeleton />} empty={<Empty icon={Tag} title={isOwn ? 'No tagged posts yet' : 'Nothing tagged yet'} body={isOwn ? 'Posts that people tag you in appear here.' : `Posts that tag @${name} appear here.`} />}><PostGrid posts={list.items} /></ListStates>;
}
export function VisionTab({ userId, isOwn, name }: P & { userId: string }) {
  const { isMobile } = useLayout(); const cols = isMobile ? 1 : 3;
  const list = useOffsetList<VisionVideo>(['vision', 'author', userId], async (p) => ({ items: (await api.vision.list({ authorId: userId, ...p })).videos }), { limit: CHUNK });
  const grid = { display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: isMobile ? 18 : 20 } as any;
  const sk = <View style={grid}>{Array.from({ length: isMobile ? 3 : 6 }, (_, i) => <View key={i} style={{ gap: 9 }}><Skeleton r={14} h={undefined as any} style={{ aspectRatio: 16 / 9 }} /><Skeleton w="80%" /><Skeleton w="40%" h={12} /></View>)}</View>;
  return (
    <ListStates list={list} skeleton={sk} empty={<Empty icon={Clapperboard} title="No Vision videos yet" body={isOwn ? 'Long videos you publish appear here.' : `@${name} has not published any Vision videos.`} />}>
      <View style={grid}>
        {list.items.map((v) => (
          <Tap key={v.id} href={`/vision/${v.id}`} hover={false} aria-label={`Watch ${v.title || 'Vision video'}`} style={{ gap: 9, borderRadius: 14 }}>
            <View style={{ aspectRatio: 16 / 9, borderRadius: 14, overflow: 'hidden' }}>
              <Img uri={v.playback?.thumbnailUrl} alt={v.title || 'Vision video'} style={StyleSheet.absoluteFill} />
              {v.durationSeconds ? <View style={{ position: 'absolute', right: 8, bottom: 8, backgroundColor: 'rgba(8,8,20,0.78)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 }}><T size={12} weight="semibold" color="#fff">{duration(v.durationSeconds)}</T></View> : null}
            </View>
            <View><T size={14.5} weight="semibold" numberOfLines={2}>{v.title || 'Untitled video'}</T><T size={13} tone="secondary">{compact(v.viewsCount)} {v.viewsCount === 1 ? 'view' : 'views'} · {timeAgo(v.createdAt)}</T></View>
          </Tap>
        ))}
      </View>
    </ListStates>
  );
}
export function SavedPosts() {
  const list = useGappyPosts(['feed', 'saved'], '/engagement/saved', true);
  const items = list.items.filter((p) => p.isSaved !== false);
  return <ListStates list={{ ...list, items }} skeleton={<GridSkeleton />} empty={<Empty icon={Bookmark} title="Nothing saved yet" body="Tap the bookmark on any post to keep it here. Only you can see what you save." />}><PostGrid posts={items} /></ListStates>;
}
