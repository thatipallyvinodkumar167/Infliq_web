import React, { Suspense, useState } from 'react';
import { Text, View } from 'react-native';
import { Link } from 'expo-router';
import { lazy } from '@/lib/lazy';
import type { Post } from '@/api/types';
import { compact } from '@/lib/format';
import { font, useLayout, useTheme } from '@/theme';
import { Skeleton, T, Tap, VerifiedIcon } from '@/ui';
import { isGhost, useOpened, useReaction } from './lib';
import { PostActions } from './PostActions';
import { PostHeader } from './PostHeader';
import { captionInMedia, PostMedia } from './PostMedia';
import { fullCaption } from './caption';
import { RichText } from './RichText';

const PostDialog = lazy(() => import('./PostDialog'));

function Lead({ post }: { post: Post }) {
  const { c } = useTheme(); const style = { fontFamily: font.semibold, color: c.text };
  if (isGhost(post)) return <Text style={style}>Ghost Note  </Text>;
  return <><Link href={`/u/${post.author!.username}` as any} style={style}>{post.author!.username}</Link>{post.author!.isVerified ? <> <VerifiedIcon size={13} /></> : null}{'  '}</>;
}

/** Full feed card. Owned by the feed feature. `eager` loads the first image at high priority. */
export const PostCard = React.memo(function PostCard({ post, eager, onComment, onDeleted }: { post: Post; eager?: boolean; onComment?: () => void; onDeleted?: () => void }) {
  const { c } = useTheme(); const { isMobile } = useLayout(); const { like } = useReaction(post);
  const [open, setOpen] = useState(false); const once = useOpened(open);
  const comment = onComment ?? (() => setOpen(true));
  const text = captionInMedia(post) ? '' : fullCaption(post); const n = post.commentsCount ?? 0;
  return (
    <View role="article" aria-label={`Post by ${isGhost(post) ? 'Ghost Note' : post.author!.username}`} style={{ backgroundColor: c.card, borderRadius: isMobile ? 20 : 24, borderWidth: 1, borderColor: c.hairline, padding: isMobile ? 10 : 14, gap: 11, boxShadow: `0 1px 3px ${c.shadow}` } as any}>
      <View style={{ paddingHorizontal: 2 }}><PostHeader post={post} onDeleted={onDeleted} /></View>
      <PostMedia post={post} eager={eager} onLike={like} />
      <View style={{ paddingHorizontal: 4, gap: 5 }}>
        <PostActions post={post} onComment={comment} />
        {post.title && post.media?.length ? <T size={15} weight="semibold">{post.title}</T> : null}
        {text ? <RichText text={text} clamp={150} lead={<Lead post={post} />} /> : null}
        {n > 0 && !post.commentsDisabled ? <Tap onPress={comment} hover={false} style={{ alignSelf: 'flex-start' }}><T size={14} tone="secondary">{n === 1 ? 'View 1 comment' : `View all ${compact(n)} comments`}</T></Tap> : null}
      </View>
      {once ? <Suspense fallback={null}><PostDialog post={post} open={open} onClose={() => setOpen(false)} /></Suspense> : null}
    </View>
  );
});

export function PostSkeleton() {
  const { c } = useTheme();
  return (
    <View aria-busy style={{ backgroundColor: c.card, borderRadius: 24, borderWidth: 1, borderColor: c.hairline, padding: 14, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}><Skeleton w={40} h={40} r={40} /><View style={{ gap: 7, flex: 1 }}><Skeleton w="34%" /><Skeleton w="20%" h={11} /></View></View>
      <Skeleton r={16} h={undefined as any} style={{ aspectRatio: 4 / 5 }} />
      <View style={{ flexDirection: 'row', gap: 18 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} w={42} h={20} r={10} />)}</View>
      <Skeleton w="72%" />
    </View>
  );
}
