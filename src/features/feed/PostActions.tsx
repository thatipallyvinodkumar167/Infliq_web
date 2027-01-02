import React, { Suspense, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Bookmark, Flame, Heart, Laugh, PartyPopper, Sparkles } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import type { Post, Reaction } from '@/api/types';
import { usePostActions } from '@/api/usePostActions';
import { compact, plural } from '@/lib/format';
import { useTheme } from '@/theme';
import { CommentIcon, FingerHeartIcon, LikePop, postHref, RepostIcon, ReshareIcon, T, Tap } from '@/ui';
import { useIsMine, useOpened, useReaction } from './lib';
import { Motion } from './motion';

const PeopleDialog = lazy(() => import('./PeopleDialog'));

const REACTIONS: { key: Reaction; label: string; color: string; emoji: string; icon: (size: number, color: string) => React.ReactNode }[] = [
  { key: 'like', label: 'Like', color: '#FF3B5C', emoji: '🫰', icon: (s, c) => <FingerHeartIcon size={s} color={c} /> },
  { key: 'love', label: 'Love', color: '#E0218A', emoji: '❤️', icon: (s, c) => <Heart size={s} color={c} fill={c} /> },
  { key: 'fire', label: 'Fire', color: '#F26B1D', emoji: '🔥', icon: (s, c) => <Flame size={s} color={c} strokeWidth={2.3} /> },
  { key: 'laugh', label: 'Laugh', color: '#D9920A', emoji: '😄', icon: (s, c) => <Laugh size={s} color={c} strokeWidth={2.3} /> },
  { key: 'clap', label: 'Clap', color: '#0E9384', emoji: '🎉', icon: (s, c) => <PartyPopper size={s} color={c} strokeWidth={2.3} /> },
  { key: 'wow', label: 'Wow', color: '#7A5AF8', emoji: '✨', icon: (s, c) => <Sparkles size={s} color={c} strokeWidth={2.3} /> },
];

/** The same six icons above the comment box on phones. A tap puts the emoji in the comment, like the mobile app. */
export function EmojiRow({ onPick, size = 24 }: { onPick: (emoji: string) => void; size?: number }) {
  return (
    <View role="group" aria-label="Add an emoji to your comment" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {REACTIONS.map((x) => <Tap key={x.key} aria-label={`Add ${x.emoji}`} onPress={() => onPick(x.emoji)} style={{ width: size + 18, height: size + 18, borderRadius: 40, alignItems: 'center', justifyContent: 'center' }}>{x.icon(size, x.color)}</Tap>)}
    </View>
  );
}

/** Six reactions to the post in a row. */
export function ReactionRow({ post, onPicked, size = 24 }: { post: Post; onPicked?: () => void; size?: number }) {
  const { c } = useTheme(); const r = useReaction(post);
  return (
    <View role="group" aria-label="React to this post" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {REACTIONS.map((x) => {
        const on = x.key === 'like' ? !!post.isLiked && !r.reaction : r.reaction === x.key;
        return <Tap key={x.key} aria-label={x.label} aria-pressed={on} {...({ title: x.label } as any)} onPress={() => { r.pick(x.key); onPicked?.(); }} style={{ width: size + 18, height: size + 18, borderRadius: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.primarySoft : undefined }}>{x.icon(size, x.color)}</Tap>;
      })}
    </View>
  );
}

function LikeButton({ post, count, onCount }: { post: Post; count: string | null; onCount: () => void }) {
  const { c } = useTheme(); const r = useReaction(post);
  const [open, setOpen] = useState(false);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null); const box = useRef<HTMLDivElement>(null);
  const later = (fn: () => void, ms: number) => { if (wait.current) clearTimeout(wait.current); wait.current = setTimeout(fn, ms); };
  useEffect(() => () => { if (wait.current) clearTimeout(wait.current); }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const on = !!post.isLiked || !!r.reaction; const cur = REACTIONS.find((x) => x.key === r.reaction);
  return (
    <div ref={box} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') later(() => setOpen(true), 480); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') later(() => setOpen(false), 220); }}>
      {open ? (
        <div style={{ position: 'absolute', bottom: '100%', left: -4, paddingBottom: 8, zIndex: 10, animation: 'iq-rise 160ms ease-out' }}>
          <View style={{ backgroundColor: c.card, borderRadius: 40, borderWidth: 1, borderColor: c.hairline, padding: 5, width: 270, boxShadow: `0 10px 30px ${c.shadow}` } as any}><ReactionRow post={post} onPicked={() => setOpen(false)} /></View>
        </div>
      ) : null}
      <Tap aria-label={cur ? `Remove ${cur.label.toLowerCase()} reaction` : post.isLiked ? 'Unlike' : 'Like'} aria-pressed={on} delayLongPress={350} onLongPress={() => setOpen(true)}
        onPress={() => { if (wait.current) clearTimeout(wait.current); setOpen(false); r.press(); }}
        {...({ onKeyDown: (e: any) => { if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); } } } as any)}
        style={{ height: 40, paddingHorizontal: 8, borderRadius: 20, justifyContent: 'center' }}>
        <LikePop on={on}>{cur ? cur.icon(24, cur.color) : <FingerHeartIcon size={24} color={post.isLiked ? c.like : c.text} />}</LikePop>
      </Tap>
      {count ? <Tap aria-label={`See who liked this, ${count}`} onPress={onCount} style={{ height: 32, justifyContent: 'center', paddingHorizontal: 4, marginLeft: -5, borderRadius: 8 }}><T size={14} weight="medium" color={on ? c.like : c.text}>{count}</T></Tap> : null}
    </div>
  );
}

/** Like (hover or long-press for reactions), comment, repost, share, save. */
export function PostActions({ post, onComment, likesLine }: { post: Post; onComment?: () => void; likesLine?: boolean }) {
  const { c } = useTheme(); const act = usePostActions(); const mine = useIsMine(post);
  const [likes, setLikes] = useState(false); const once = useOpened(likes);
  const nLikes = post.likesCount ?? 0; const showLikes = !post.hideLikeCount || mine;
  const btn = (label: string, icon: React.ReactNode, n: number, onPress: () => void, color = c.text, pressed?: boolean) => (
    <Tap aria-label={n ? `${label}, ${compact(n)}` : label} aria-pressed={pressed} onPress={onPress} style={{ height: 40, paddingHorizontal: 8, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 6 }}>{icon}{n ? <T size={14} weight="medium" color={color}>{compact(n)}</T> : null}</Tap>
  );
  return (
    <View>
      <Motion />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginHorizontal: -8 }}>
        <LikeButton post={post} count={showLikes && !likesLine && nLikes ? compact(nLikes) : null} onCount={() => setLikes(true)} />
        {onComment && !post.commentsDisabled ? btn('Comment', <CommentIcon size={23} color={c.text} />, post.commentsCount ?? 0, onComment) : null}
        {btn(post.isReposted ? 'Undo repost' : 'Repost', <RepostIcon size={27} color={post.isReposted ? c.success : c.text} />, post.repostsCount ?? 0, () => act.toggleRepost(post), post.isReposted ? c.success : c.text, !!post.isReposted)}
        {btn('Share', <ReshareIcon size={25} color={c.text} />, post.hideShareCount && !mine ? 0 : post.sharesCount ?? 0, () => { void act.share(post, postHref(post)); })}
        <View style={{ flex: 1 }} />
        {btn(post.isSaved ? 'Remove from saved' : 'Save', <Bookmark size={23} color={post.isSaved ? c.primaryText : c.text} fill={post.isSaved ? c.primaryText : 'transparent'} strokeWidth={1.9} />, 0, () => act.toggleSave(post), undefined, !!post.isSaved)}
      </View>
      {likesLine && showLikes && nLikes ? <Tap onPress={() => setLikes(true)} hover={false} style={{ alignSelf: 'flex-start' }}><T size={14} weight="semibold">{plural(nLikes, 'like')}</T></Tap> : null}
      {once ? <Suspense fallback={null}><PeopleDialog open={likes} onClose={() => setLikes(false)} title="Likes" queryKey={['likes', post.id, nLikes]} load={() => api.engage.likes(post.id).then((r) => r.users)} emptyTitle="No likes yet" emptyBody="Be the first to like this post." /></Suspense> : null}
    </View>
  );
}
