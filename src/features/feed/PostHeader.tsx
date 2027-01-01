import React, { Suspense, useState } from 'react';
import { View } from 'react-native';
import { Link } from 'expo-router';
import { Clapperboard, Ghost, MapPin, MoreHorizontal, Music2 } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import type { Post } from '@/api/types';
import { dateTime, timeAgo } from '@/lib/format';
import { useTheme } from '@/theme';
import { Avatar, IconButton, postHref, T, Tap, Username } from '@/ui';
import { AvatarLink } from '@/features/feed/AvatarLink';
import { isGhost, useOpened } from './lib';

const PeopleDialog = lazy(() => import('./PeopleDialog'));
const PostMenu = lazy(() => import('./PostMenu').then((m) => ({ default: m.PostMenu })));

export function GhostAvatar({ size = 40 }: { size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size, backgroundColor: '#1B1340', alignItems: 'center', justifyContent: 'center' }}><Ghost size={size * 0.52} color="#C9B6FF" /></View>;
}

/** Author, time, tagged people, place and audio, plus the "more" menu. */
export function PostHeader({ post, onDeleted, right }: { post: Post; onDeleted?: () => void; right?: React.ReactNode }) {
  const { c } = useTheme(); const ghost = isGhost(post);
  const [menu, setMenu] = useState(false); const menuOnce = useOpened(menu);
  const [people, setPeople] = useState(false); const peopleOnce = useOpened(people);
  const tagged = post.taggedUsers ?? []; const track = post.audio_track;
  const audio = track?.title ? [track.title, track.artist].filter(Boolean).join(' · ') : '';
  const place = post.location || post.city || '';
  const sub = (icon: React.ReactNode, text: string) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1, minWidth: 0 }}>{icon}<T size={12.5} tone="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>{text}</T></View>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 44 }}>
      {ghost ? <GhostAvatar /> : <AvatarLink user={post.author} size={40} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ flexShrink: 1, minWidth: 0 }}><Username user={ghost ? null : post.author} size={14.5} /></View>
          <Link href={postHref(post) as any} aria-label={`Open post from ${dateTime(post.created_at)}`}><T size={13} tone="secondary">· {timeAgo(post.created_at)}</T></Link>
          {post.type === 'vision' || post.type === 'short' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.primarySoft, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 }}><Clapperboard size={11} color={c.primaryText} /><T size={11} weight="semibold" tone="primary">{post.type === 'vision' ? 'Vision' : 'Short'}</T></View> : null}
        </View>
        {tagged.length ? (
          <Tap onPress={() => setPeople(true)} hover={false} aria-label="See tagged people" style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
            <T size={12.5} tone="secondary" numberOfLines={1}>with <T size={12.5} weight="semibold">{tagged[0].username}</T>{tagged.length > 1 ? ` and ${tagged.length - 1} ${tagged.length === 2 ? 'other' : 'others'}` : ''}</T>
          </Tap>
        ) : null}
        {place || audio || ghost ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {ghost && !place && !audio ? <T size={12.5} tone="secondary">Posted anonymously</T> : null}
            {place ? sub(<MapPin size={12} color={c.muted} />, place) : null}
            {audio ? sub(<Music2 size={12} color={c.muted} />, audio) : null}
          </View>
        ) : null}
      </View>
      {right}
      <IconButton label="More options" size={36} onPress={() => setMenu(true)} icon={<MoreHorizontal size={20} color={c.text} />} />
      <Suspense fallback={null}>
        {menuOnce ? <PostMenu post={post} open={menu} onClose={() => setMenu(false)} onDeleted={onDeleted} /> : null}
        {peopleOnce ? <PeopleDialog open={people} onClose={() => setPeople(false)} title="Tagged people" users={tagged} /> : null}
      </Suspense>
    </View>
  );
}
