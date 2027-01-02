import React, { Suspense, useEffect, useState } from 'react';
import { barStyle } from '@/shell/Backdrop';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bookmark, Clapperboard, Grid3x3, Lock, Tag, UserX, Ban, type LucideIcon } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { ApiError, errorMessage } from '@/api/client';
import { useAuth } from '@/auth/store';
import { useLayout, useTheme } from '@/theme';
import { Button, Empty, ErrorState, GridSkeleton, Page, PlayNavIcon, Skeleton, Tabs, toast } from '@/ui';
import { FollowButton, useStats } from '@/ui/FollowButton';
import { setRelation, useAuthorPosts, useProfile, useRelation } from './lib';
import { ProfileHeader } from './ProfileHeader';
import { Highlights } from './Highlights';
import { PostsTab, SavedPosts, ShortsTab, TaggedTab, VisionTab } from './ProfileGrids';

const PeopleDialog = lazy(() => import('./PeopleDialog'));
type Tab = 'posts' | 'shorts' | 'vision' | 'tagged' | 'saved';
const TABS: Tab[] = ['posts', 'shorts', 'vision', 'tagged', 'saved'];

export default function ProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const name = String(username ?? '').replace(/^@/, '');
  return <Profile key={name.toLowerCase()} username={name} />;
}

function Profile({ username }: { username: string }) {
  const { c } = useTheme(); const { isMobile } = useLayout(); const router = useRouter();
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const authed = useAuth((s) => s.status === 'authed');
  const { user, isOwn, isPending, error, refetch } = useProfile(username);
  const stats = useStats(user?.id);
  const blocked = useRelation('blocked', user?.id, authed && !isOwn);
  const [people, setPeople] = useState<'followers' | 'following' | null>(null);
  const [unblocking, setUnblocking] = useState(false);
  const tab: Tab = TABS.includes(tabParam as Tab) && (tabParam !== 'saved' || isOwn) ? (tabParam as Tab) : 'posts';
  useEffect(() => { document.title = user ? `${user.name || user.username} (@${user.username}) · INFLIQ` : `@${username} · INFLIQ`; }, [user, username]);

  const gated = !!user?.isPrivate && !isOwn;
  const checking = gated && authed && stats.isPending;
  const locked = gated && !checking && !stats.data?.isFollowing;
  const visible = !!user && !checking && !locked && !blocked.on;
  // Both are read here because the header shows their counts; the tabs reuse the same cache.
  const posts = useAuthorPosts(user?.id, 'post', visible);
  const shorts = useAuthorPosts(user?.id, 'short', visible);

  if (isPending) return <Page width={940}><ProfileSkeleton /></Page>;
  if (!user) {
    const missing = error instanceof ApiError && error.status === 404;
    return (
      <Page width={940}>
        {missing || !username ? <Empty icon={UserX} title="This profile is not available" body="The link may be wrong, the username may have changed, or the account may have been removed." action={{ label: 'Explore INFLIQ', onPress: () => router.push('/explore' as any) }} />
          : <ErrorState error={error} onRetry={() => void refetch()} />}
      </Page>
    );
  }

  const unblock = async () => {
    setUnblocking(true);
    try { await setRelation('blocked', user, false); toast.success(`@${user.username} unblocked`); } catch (e) { toast.error(errorMessage(e)); }
    setUnblocking(false);
  };
  const icon = (I: LucideIcon) => (col: string) => <I size={19} color={col} />;
  const tabs = [
    { key: 'posts' as Tab, label: 'Posts', icon: icon(Grid3x3) },
    { key: 'shorts' as Tab, label: 'Shorts', icon: (col: string) => <PlayNavIcon size={18} color={col} /> },
    { key: 'vision' as Tab, label: 'Vision', icon: icon(Clapperboard) },
    { key: 'tagged' as Tab, label: 'Tagged', icon: icon(Tag) },
    ...(isOwn ? [{ key: 'saved' as Tab, label: 'Saved', icon: icon(Bookmark) }] : []),
  ].map((t) => ({ ...t, hideLabel: isMobile }));

  return (
    <Page width={940}>
      <ProfileHeader user={user} isOwn={isOwn} blocked={blocked.on} stats={stats.data} statsFailed={stats.isError}
        counts={visible ? { posts: count(posts), shorts: count(shorts) } : null}
        onPeople={blocked.on ? undefined : (k) => (locked ? toast.error('Follow this account to see its followers.') : setPeople(k))} />
      {blocked.on ? (
        <View style={{ borderTopWidth: 1, borderColor: c.hairline, marginTop: 24, alignItems: 'center' }}>
          <Empty icon={Ban} title={`You blocked @${user.username}`} body="You do not see each other's posts. Unblock to view this profile again." />
          <Button title="Unblock" variant="secondary" loading={unblocking} onPress={() => void unblock()} style={{ marginTop: -32, marginBottom: 40 }} />
        </View>
      ) : locked ? (
        <View style={{ borderTopWidth: 1, borderColor: c.hairline, marginTop: 24, alignItems: 'center' }}>
          <Empty icon={Lock} title="This account is private" body={stats.data?.isRequested ? `Your follow request was sent. You will see posts once @${user.username} accepts.` : `Follow @${user.username} to see their photos and videos.`} />
          <View style={{ marginTop: -32, marginBottom: 40 }}><FollowButton userId={user.id} username={user.username} size="md" /></View>
        </View>
      ) : checking ? <View style={{ marginTop: 32 }}><GridSkeleton /></View> : (
        <>
          <Highlights user={user} isOwn={isOwn} />
          <View style={{ position: 'sticky' as any, top: 0, zIndex: 10, ...barStyle, marginTop: 20, marginBottom: 12 }}>
            <Tabs tabs={tabs} value={tab} onChange={(k) => router.setParams({ tab: k } as any)} center={!isMobile} />
          </View>
          <View style={{ minHeight: 420 }}>
            {tab === 'posts' ? <PostsTab list={posts} isOwn={isOwn} name={user.username} /> : tab === 'shorts' ? <ShortsTab list={shorts} isOwn={isOwn} name={user.username} />
              : tab === 'vision' ? <VisionTab userId={user.id} isOwn={isOwn} name={user.username} /> : tab === 'tagged' ? <TaggedTab userId={user.id} isOwn={isOwn} name={user.username} /> : <SavedPosts />}
          </View>
        </>
      )}
      {people ? <Suspense fallback={null}><PeopleDialog user={user} kind={people} onKind={setPeople} onClose={() => setPeople(null)} /></Suspense> : null}
    </Page>
  );
}

/** The API has no post total, so the header shows what is loaded, with "+" until the last chunk arrives. */
function count(l: { items: unknown[]; isPending: boolean; hasNextPage: boolean; isError: boolean }): string | null {
  return l.isPending || (l.isError && !l.items.length) ? null : `${l.items.length}${l.hasNextPage ? '+' : ''}`;
}

function ProfileSkeleton() {
  const { isMobile } = useLayout(); const s = isMobile ? 84 : 150;
  return (
    <View aria-label="Loading profile" style={{ gap: 28 }}>
      <View style={{ flexDirection: 'row', gap: isMobile ? 20 : 56, alignItems: 'center', paddingLeft: isMobile ? 0 : 30 }}>
        <Skeleton w={s} h={s} r={s} /><View style={{ flex: 1, gap: 14 }}><Skeleton w="45%" h={22} /><Skeleton w="75%" /><Skeleton w="60%" /></View>
      </View>
      <GridSkeleton />
    </View>
  );
}
