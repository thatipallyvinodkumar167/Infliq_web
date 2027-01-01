import React from 'react';
import { View } from 'react-native';
import { useAuth } from '@/auth/store';
import type { Post } from '@/api/types';
import { dateTime } from '@/lib/format';
import { useTheme } from '@/theme';
import { Avatar, T, Username } from '@/ui';
import { AvatarLink } from '@/features/feed/AvatarLink';
import { FollowButton, useStats } from '@/ui/FollowButton';
import { Comments, composerId } from '@/features/comments/Comments';
import { fullCaption } from './caption';
import { isGhost } from './lib';
import { PostActions } from './PostActions';
import { GhostAvatar, PostHeader } from './PostHeader';
import { captionInMedia } from './PostMedia';
import { RichText } from './RichText';

/** Follow action for posts by people the viewer does not follow yet. */
export function HeaderFollow({ post }: { post: Post }) {
  const me = useAuth((s) => s.me); const author = isGhost(post) ? null : post.author;
  const { data } = useStats(me && author && author.id !== me.id ? author.id : null);
  return data && !data.isFollowing && author ? <FollowButton userId={author.id} username={author.username} /> : null;
}

/** Right side of the post dialog and page: author, caption, comments, actions, composer. */
export function PostPanel({ post, onDeleted, autoFocus }: { post: Post; onDeleted?: () => void; autoFocus?: boolean }) {
  const { c } = useTheme(); const text = captionInMedia(post) ? '' : fullCaption(post);
  const caption = text || (post.title && post.media?.length) ? (
    <View style={{ flexDirection: 'row', gap: 11 }}>
      {isGhost(post) ? <GhostAvatar size={36} /> : <AvatarLink user={post.author} size={36} />}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Username user={isGhost(post) ? null : post.author} size={13.5} />{post.title ? <T weight="semibold">{post.title}</T> : null}{text ? <RichText text={text} clamp={600} /> : null}</View>
    </View>
  ) : null;
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <View style={{ paddingHorizontal: 16, paddingVertical: 11, borderBottomWidth: 1, borderColor: c.hairline }}><PostHeader post={post} onDeleted={onDeleted} right={<HeaderFollow post={post} />} /></View>
      <Comments fill postId={post.id} postAuthorId={post.author_id} disabled={post.commentsDisabled} header={caption} autoFocus={autoFocus}
        above={<View><PostActions post={post} likesLine onComment={() => document.getElementById(composerId(post.id))?.focus()} /><T size={12} tone="secondary">{dateTime(post.created_at)}</T></View>} />
    </View>
  );
}
