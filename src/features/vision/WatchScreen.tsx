import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { Bookmark, Clapperboard, MoreHorizontal, Share2 } from 'lucide-react-native';
import { ApiError } from '@/api/client';
import { api } from '@/api/endpoints';
import { usePostActions } from '@/api/usePostActions';
import type { Chapter, VisionVideo } from '@/api/types';
import { Comments } from '@/features/comments/Comments';
import { PostMenu } from '@/features/feed/PostMenu';
import { compact, duration, plural, longDate } from '@/lib/format';
import { useLayout, useTheme } from '@/theme';
import { Avatar, Button, Empty, ErrorState, BurstOnLike, FingerHeartIcon, LikePop, RepostIcon, SectionTitle, Skeleton, T, Tap, Toggle, Username } from '@/ui';
import { FollowButton, useStats } from '@/ui/FollowButton';
import { RichText, withTags } from '@/video/RichText';
import { cachedVideo, isPlayable, visionTitle } from './data';
import { usePlayerPrefs } from './prefs';
import { chapterAt } from './Scrubber';
import { RowSkeleton, VisionRow } from './VisionCard';
import { VisionPlayer, type PlayerHandle } from './VisionPlayer';

/** Videos opened this visit, so autoplay moves on instead of bouncing between two. */
const opened = new Set<string>();

export default function WatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const router = useRouter();
  const { isMobile, isDesktop } = useLayout();
  const { theatre: wantsTheatre, autoplay, set } = usePlayerPrefs();
  const theatre = wantsTheatre && isDesktop;
  const player = useRef<PlayerHandle>(null);
  const [sec, setSec] = useState(0);

  const q = useQuery({
    queryKey: ['vision', 'detail', id], queryFn: () => api.vision.get(id), enabled: !!id,
    placeholderData: () => { const v = cachedVideo(id); return v ? { video: v, relatedVideos: [] } : undefined; },
  });
  const video = q.data?.video;
  const related = useMemo(() => (q.data?.relatedVideos ?? []).filter((v) => v.id !== id && isPlayable(v)), [q.data, id]);
  const next = related.find((v) => !opened.has(v.id)) ?? related[0];

  useEffect(() => { opened.add(id); setSec(0); window.scrollTo(0, 0); }, [id]);
  useEffect(() => { document.title = `${video ? visionTitle(video) : 'Vision'} · INFLIQ`; }, [video]);
  const goNext = useCallback((v: VisionVideo) => router.push(`/vision/${v.id}` as any), [router]);
  const seekTo = useCallback((s: number) => { player.current?.seek(s); if (!isMobile) window.scrollTo({ top: 0, behavior: 'smooth' }); }, [isMobile]);

  if (!video && q.isError) return (
    <View role="main" style={{ paddingTop: 60 }}>
      {q.error instanceof ApiError && [400, 403, 404].includes(q.error.status) ? <Empty icon={Clapperboard} title="This video is not available" body="It may have been removed, or the link may be wrong." action={{ label: 'Browse Vision', onPress: () => router.replace('/vision' as any) }} /> : <ErrorState error={q.error} onRetry={() => void q.refetch()} />}
    </View>
  );

  const gap = 24; const side = isMobile ? 0 : gap;
  const grid: React.CSSProperties = isDesktop
    ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 390px', gridTemplateRows: 'auto auto 1fr', columnGap: 28, padding: theatre ? `0 ${gap}px 64px` : `${gap}px ${gap}px 64px` }
    : { display: 'flex', flexDirection: 'column', padding: `${side}px ${side}px 96px` };
  const place = (column: string, row: string): React.CSSProperties => (isDesktop ? { gridColumn: column, gridRow: row, minWidth: 0 } : { minWidth: 0, padding: isMobile ? '0 16px' : 0 });
  const stage: React.CSSProperties = theatre
    ? { gridColumn: '1 / -1', gridRow: '1', margin: `0 -${gap}px`, height: 'min(calc(100dvh - 150px), 56.25vw)', minHeight: 360 }
    : { ...(isDesktop ? { gridColumn: '1', gridRow: '1', minWidth: 0 } : {}), width: '100%', aspectRatio: '16/9', maxHeight: isMobile ? undefined : 'calc(100dvh - 170px)', ...(isMobile ? { position: 'sticky', top: 0, zIndex: 10 } : {}) };

  return (
    <main style={{ width: '100%', maxWidth: theatre ? undefined : 1760, margin: '0 auto', boxSizing: 'border-box', ...grid }}>
      <div style={stage}>
        {video ? <VisionPlayer ref={player} video={video} next={next} onNext={goNext} onSecond={setSec} theatre={theatre} canTheatre={isDesktop} /> : <Skeleton h={undefined as any} r={isMobile ? 0 : 18} style={{ height: '100%' }} />}
      </div>
      <div style={place('1', '2')}>{video ? <Details key={video.id} video={video} sec={sec} onSeek={seekTo} /> : <DetailsSkeleton />}</div>
      <aside aria-label="Up next" style={place('2', theatre ? '2 / span 2' : '1 / span 3')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: theatre || !isDesktop ? 22 : 0, marginBottom: 14 }}>
          <T size={17} weight="bold" role="heading" aria-level={2} style={{ flex: 1 }}>Up next</T>
          <T size={13.5} tone="secondary" style={{ marginRight: 10 }}>Autoplay</T><Toggle label="Autoplay next video" value={autoplay} onChange={(v) => set({ autoplay: v })} />
        </View>
        <UpNext key={id} videos={related} loading={!q.data || q.isPlaceholderData} short={!isDesktop} />
      </aside>
      <div style={place('1', '3')}>{video ? <Discussion key={video.id} video={video} /> : null}</div>
    </main>
  );
}

const UpNext = memo(function UpNext({ videos, loading, short }: { videos: VisionVideo[]; loading: boolean; short: boolean }) {
  const [all, setAll] = useState(false);
  if (loading) return <View style={{ gap: 14 }}>{[0, 1, 2, 3].map((i) => <RowSkeleton key={i} />)}</View>;
  if (!videos.length) return <T tone="secondary">No related videos yet. <Link href={'/vision' as any}><T tone="primary" weight="semibold">Browse Vision</T></Link></T>;
  const list = short && !all ? videos.slice(0, 4) : videos;
  return <View style={{ gap: 14 }}>{list.map((v) => <VisionRow key={v.id} video={v} />)}{list.length < videos.length ? <Button title="Show more videos" variant="secondary" full onPress={() => setAll(true)} /> : null}</View>;
});

const usePost = (id: string) => useQuery({ queryKey: ['post', id], queryFn: () => api.posts.get(id) });

const Discussion = memo(function Discussion({ video }: { video: VisionVideo }) {
  const { data } = usePost(video.id); const n = data?.post?.commentsCount ?? 0;
  return <View><SectionTitle>{n && !video.commentsDisabled ? `Comments ${compact(n)}` : 'Comments'}</SectionTitle><Comments postId={video.id} postAuthorId={video.author?.id ?? null} disabled={video.commentsDisabled} /></View>;
});

function Details({ video, sec, onSeek }: { video: VisionVideo; sec: number; onSeek: (s: number) => void }) {
  const { c } = useTheme(); const { isMobile } = useLayout(); const router = useRouter();
  const act = usePostActions(); const { data } = usePost(video.id); const post = data?.post;
  const { data: stats } = useStats(video.author?.id);
  const [menu, setMenu] = useState(false);
  const wait = !post;
  const date = longDate(video.createdAt);
  return (
    <View style={{ gap: 16, paddingTop: 18 }}>
      <T size={isMobile ? 19 : 23} weight="bold" role="heading" aria-level={1} style={{ overflowWrap: 'anywhere' } as any}>{visionTitle(video)}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 20, rowGap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0, ...(isMobile ? { width: '100%' } : {}) }}>
          <Avatar user={video.author} size={44} link />
          <View style={{ minWidth: 0, flexShrink: 1, ...(isMobile ? { flexGrow: 1 } : { marginRight: 8 }) }}><Username user={video.author} size={15.5} />{stats && video.author ? <T size={13} tone="secondary">{plural(stats.followersCount, 'follower')}</T> : null}</View>
          {video.author ? <FollowButton userId={video.author.id} username={video.author.username} /> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Pill label={post?.isLiked ? 'Unlike' : 'Like'} on={!!post?.isLiked} disabled={wait} text={video.hideLikeCount ? 'Like' : compact(post?.likesCount)} onPress={() => post && act.toggleLike(post)} icon={<View key={post?.id}><LikePop on={!!post?.isLiked}><FingerHeartIcon size={20} color={post?.isLiked ? c.like : c.text} /></LikePop><BurstOnLike on={!!post?.isLiked} size={52} /></View>} />
          <Pill label={post?.isReposted ? 'Undo repost' : 'Repost'} on={!!post?.isReposted} disabled={wait} text={compact(post?.repostsCount)} onPress={() => post && act.toggleRepost(post)} icon={<RepostIcon size={22} color={post?.isReposted ? c.success : c.text} />} />
          <Pill label={post?.isSaved ? 'Remove from saved' : 'Save'} on={!!post?.isSaved} disabled={wait} text={post?.isSaved ? 'Saved' : 'Save'} onPress={() => post && act.toggleSave(post)} icon={<Bookmark size={19} color={post?.isSaved ? c.primaryText : c.text} fill={post?.isSaved ? c.primaryText : 'none'} />} />
          <Pill label="Share" text={isMobile ? undefined : 'Share'} onPress={() => void act.share({ id: video.id, title: visionTitle(video) }, `/vision/${video.id}`)} icon={<Share2 size={19} color={c.text} />} />
          <Pill label="More options" disabled={wait} onPress={() => setMenu(true)} icon={<MoreHorizontal size={20} color={c.text} />} />
        </View>
      </View>
      <Description video={video} date={date} />
      {video.chapters?.length ? <Chapters chapters={video.chapters} sec={sec} onSeek={onSeek} /> : null}
      {post && menu ? <PostMenu post={post} open onClose={() => setMenu(false)} onDeleted={() => router.replace('/vision' as any)} /> : null}
    </View>
  );
}

function Pill({ label, text, icon, onPress, on, disabled }: { label: string; text?: string; icon: React.ReactNode; onPress: () => void; on?: boolean; disabled?: boolean }) {
  const { c } = useTheme(); const { isMobile } = useLayout();
  return <Tap aria-label={text && text !== label ? `${label}, ${text}` : label} aria-pressed={on} disabled={disabled} onPress={onPress} hover={c.hairline} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 42, minWidth: 46, paddingHorizontal: text && !isMobile ? 15 : 11, borderRadius: 42, backgroundColor: c.elevated }}>{icon}{text ? <T size={14} weight="semibold">{text}</T> : null}</Tap>;
}

function Description({ video, date }: { video: VisionVideo; date: string }) {
  const { c } = useTheme(); const [open, setOpen] = useState(false);
  const text = withTags(video.description, video.hashtags); const long = text.length > 260 || text.split('\n').length > 3;
  return (
    <View style={{ backgroundColor: c.subtle, borderWidth: 1, borderColor: c.hairline, borderRadius: 16, padding: 16, gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <T size={14} weight="semibold">{plural(video.viewsCount ?? 0, 'view')}</T><T size={14} tone="secondary">{date}</T>
        {video.category ? <Link href={`/vision?category=${encodeURIComponent(video.category)}` as any}><T size={14} weight="semibold" tone="primary">{video.category}</T></Link> : null}
        {video.location ? <T size={14} tone="secondary">{video.location}</T> : null}
      </View>
      {text ? <T size={14.5} lh={22} numberOfLines={long && !open ? 3 : undefined} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } as any}><RichText text={text} /></T> : null}
      {long ? <Tap hover={false} aria-expanded={open} onPress={() => setOpen(!open)} style={{ alignSelf: 'flex-start', paddingVertical: 4 }}><T size={14} weight="bold">{open ? 'Show less' : 'Show more'}</T></Tap> : null}
    </View>
  );
}

function Chapters({ chapters, sec, onSeek }: { chapters: Chapter[]; sec: number; onSeek: (s: number) => void }) {
  const { c } = useTheme(); const list = useMemo(() => [...chapters].sort((a, b) => a.startSeconds - b.startSeconds), [chapters]); const now = chapterAt(list, sec);
  return (
    <View>
      <T size={17} weight="bold" role="heading" aria-level={2} style={{ marginBottom: 8 }}>Chapters</T>
      <View style={{ borderWidth: 1, borderColor: c.hairline, borderRadius: 16, padding: 6 }}>
        {list.map((x) => { const on = x === now; return (
          <Tap key={`${x.startSeconds}-${x.title}`} aria-current={on ? 'true' : undefined} aria-label={`Play from ${duration(x.startSeconds)}, ${x.title}`} onPress={() => onSeek(x.startSeconds)} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', minHeight: 44, paddingHorizontal: 12, borderRadius: 11, backgroundColor: on ? c.primarySoft : undefined }}>
            <T size={13.5} weight="semibold" tone="primary" style={{ minWidth: 52, fontVariant: ['tabular-nums'] }}>{duration(x.startSeconds)}</T><T size={14.5} weight={on ? 'semibold' : 'regular'} style={{ flex: 1 }}>{x.title}</T>
          </Tap>); })}
      </View>
    </View>
  );
}
const DetailsSkeleton = () => <View style={{ gap: 16, paddingTop: 20 }}><Skeleton w="62%" h={24} /><View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Skeleton w={44} h={44} r={44} /><View style={{ gap: 8 }}><Skeleton w={130} /><Skeleton w={80} h={12} /></View></View><Skeleton h={90} r={16} /></View>;
