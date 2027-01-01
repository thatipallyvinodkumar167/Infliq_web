import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Link, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { FileQuestion, Lock } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { ApiError } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Post, UserSummary } from '@/api/types';
import { useAuth } from '@/auth/store';
import { useLayout, useTheme } from '@/theme';
import { Avatar, Card, Empty, ErrorState, GridSkeleton, Page, PostGrid, SectionTitle, Skeleton, T } from '@/ui';
import { AvatarLink } from '@/features/feed/AvatarLink';
import { FollowButton } from '@/ui/FollowButton';
import { Comments, CommentsSkeleton, composerId } from '@/features/comments/Comments';
import { isGhost, linkTo, recordView, settle, useDocumentScroll, useReaction } from './lib';
import { PostCard, PostSkeleton } from './PostCard';
import { PostMedia } from './PostMedia';
import { PostPanel } from './PostPanel';

const LIVE = ['likesCount', 'commentsCount', 'sharesCount', 'savesCount', 'repostsCount', 'isLiked', 'isSaved', 'isReposted'] as const;
const pickLive = (x: any): Partial<Post> => Object.fromEntries(LIVE.filter((k) => x?.[k] !== undefined).map((k) => [k, x[k]]));

/** Looks through cached feeds and grids for the counters that GET /posts/:id leaves out. */
function cachedLive(id: string): Partial<Post> {
  let hit: any;
  const walk = (v: any): void => {
    if (!v || typeof v !== 'object' || hit) return;
    if (Array.isArray(v)) return v.forEach(walk);
    if (v.id === id && 'media' in v && v.likesCount !== undefined) { hit = v; return; }
    for (const k of ['pages', 'items', 'posts', 'post', 'shorts']) if (k in v) walk(v[k]);
  };
  queryClient.getQueriesData({}).forEach(([, d]) => walk(d));
  return pickLive(hit);
}
/** Post detail plus its counters. The batch metrics call is a read; if it fails the page still opens. */
async function loadPost(id: string) {
  const known = cachedLive(id);
  const [{ post }, live] = await Promise.all([
    api.posts.get(id),
    api.engage.metrics([id]).then(({ metrics: m }) => pickLive(Array.isArray(m) ? m.find((x: any) => (x.postId ?? x.post_id ?? x.id) === id) : m?.[id])).catch(() => ({})),
  ]);
  await settle([post]);
  return { post: { ...known, ...post, ...live } as Post };
}

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PostPage key={id} id={id} />;
}

function PostPage({ id }: { id: string }) {
  const router = useRouter(); const { isMobile, isDesktop, width, height } = useLayout(); const status = useAuth((s) => s.status);
  const q = useQuery({ queryKey: ['post', id], queryFn: () => loadPost(id), enabled: status !== 'loading' });
  const post = q.data?.post;
  useDocumentScroll(`post:${id}`, !!post);
  useEffect(() => { if (post) recordView(post.id); }, [post?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/' as any));
  const two = !isMobile && width >= 900; const h = Math.min(Math.max(height - 150, 520), 860);

  if (post?.type === 'story' && post.author) return <Redirect href={linkTo(post) as any} />;
  let body: React.ReactNode;
  if (q.isError && !post) body = <Problem error={q.error} onRetry={() => { void q.refetch(); }} />;
  else if (!post) body = two
    ? <Card pad={0} style={{ flexDirection: 'row', height: h, overflow: 'hidden' }}><Skeleton r={0} h={h} style={{ flex: 1 }} /><View style={{ width: isDesktop ? 420 : 350, padding: 18 }}><CommentsSkeleton n={5} /></View></Card>
    : <PostSkeleton />;
  else body = (<>
    {two ? <Split post={post} h={h} panel={isDesktop ? 420 : 350} onDeleted={leave} /> : (
      <View style={{ gap: 18, maxWidth: 600, width: '100%', alignSelf: 'center' }}>
        <PostCard post={post} eager onDeleted={leave} onComment={() => document.getElementById(composerId(post.id))?.focus()} />
        <View style={{ paddingHorizontal: isMobile ? 16 : 4 }}><Comments postId={post.id} postAuthorId={post.author_id} disabled={post.commentsDisabled} /></View>
      </View>
    )}
    {isGhost(post) ? null : <MoreFrom author={post.author!} not={post.id} pad={isMobile ? 16 : 0} />}
  </>);
  return <Page title="Post" back width={two ? 1140 : 640} bare>{body}</Page>;
}

function Split({ post, h, panel, onDeleted }: { post: Post; h: number; panel: number; onDeleted: () => void }) {
  const { c } = useTheme(); const { like } = useReaction(post);
  const stage = !!post.media?.length || !!post.caption || !!post.audio_track?.title;
  return (
    <Card pad={0} style={{ flexDirection: 'row', height: h, overflow: 'hidden', borderRadius: 24, ...(stage ? {} : { maxWidth: 640, width: '100%', alignSelf: 'center' }) }}>
      {stage ? <View style={{ flex: 1, minWidth: 0, backgroundColor: '#07080F' }}><PostMedia post={post} fill rounded={0} eager onLike={like} /></View> : null}
      <View style={stage ? { width: panel, borderLeftWidth: 1, borderColor: c.hairline } : { flex: 1 }}><PostPanel post={post} onDeleted={onDeleted} /></View>
    </Card>
  );
}

function MoreFrom({ author, not, pad }: { author: UserSummary; not: string; pad: number }) {
  const { isMobile } = useLayout();
  const q = useQuery({ queryKey: ['feed', 'author', author.id, 'more'], queryFn: () => api.posts.list({ authorId: author.id, limit: 9 }) });
  // This endpoint leaves the counters out, so the hover overlay is switched off rather than showing zeros.
  const posts = (q.data?.posts ?? []).filter((p) => p.id !== not && p.type !== 'story' && !isGhost(p)).slice(0, isMobile ? 6 : 8).map((p) => (p.likesCount === undefined ? { ...p, hideLikeCount: true } : p));
  if (q.isError || (!q.isPending && !posts.length)) return null;
  return (
    <View style={{ marginTop: 26, paddingHorizontal: pad }}>
      <SectionTitle right={<Link href={`/u/${author.username}` as any}><T size={14} weight="semibold" tone="primary">View profile</T></Link>}>{`More from ${author.username}`}</SectionTitle>
      {q.isPending ? <GridSkeleton count={isMobile ? 3 : 4} columns={isMobile ? 3 : 4} /> : <PostGrid posts={posts} columns={isMobile ? 3 : 4} gap={isMobile ? 4 : 8} />}
    </View>
  );
}

function Problem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const router = useRouter(); const e = error instanceof ApiError ? error : null; const author = e?.data?.author as UserSummary | undefined;
  if (e?.code === 'PRIVATE_ACCOUNT') return (
    <View style={{ alignItems: 'center' }}>
      <Empty icon={Lock} title="This account is private" body={author ? `Follow @${author.username} to see their posts.` : 'Only approved followers can see this post.'} />
      {author ? <View style={{ alignItems: 'center', gap: 12, marginTop: -30 }}><AvatarLink user={author} size={64} /><T weight="semibold">{author.username}</T><FollowButton userId={author.id} username={author.username} size="md" /></View> : null}
    </View>
  );
  if (e && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) return <Empty icon={FileQuestion} title="This post is not available" body="It may have been deleted or archived, or you may not have access to it." action={{ label: 'Go to home', onPress: () => router.replace('/' as any) }} />;
  return <ErrorState error={error} onRetry={onRetry} />;
}
