import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AtSign, Bell, BellOff, Check, CheckCheck, CornerUpLeft, Ellipsis, Lock, MessageCircle, Play, Repeat2, Send, Settings, Trash2, UserCheck, UserPlus, Users, type LucideIcon } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient, useOffsetList } from '@/api/query';
import type { AppNotification } from '@/api/types';
import { useAuth } from '@/auth/store';
import { timeAgo } from '@/lib/format';
import { useLayout, useTheme, type Palette } from '@/theme';
import { Avatar, Button, Chip, Empty, ErrorState, FingerHeartIcon, IconButton, Img, LoadMore, LogoMark, mediaThumb, MenuDialog, Page, postHref, SectionTitle, Skeleton, T, Tap, toast, UserRow } from '@/ui';
import { Once, RefreshShine } from '@/ui/Motion';
import { FollowButton } from '@/ui/FollowButton';
import { useInView } from '@/video/useInView';

type Filter = 'all' | 'unread';
type Cache = { pages: { items: AppNotification[]; hasMore?: boolean }[]; pageParams: number[] };
const LIMIT = 20;

const patchLists = (f: (l: AppNotification[]) => AppNotification[]) => queryClient.setQueriesData<Cache>({ queryKey: ['notifications'] }, (d) => d && { ...d, pages: d.pages.map((p) => ({ ...p, items: f(p.items), hasMore: p.hasMore ?? p.items.length >= LIMIT })) });
const setUnread = (f: (n: number) => number) => queryClient.setQueryData<number>(['unread'], (n) => Math.max(0, f(n ?? 0)));
const resync = () => { void queryClient.invalidateQueries({ queryKey: ['notifications'] }); void queryClient.invalidateQueries({ queryKey: ['unread'] }); };

const isPost = (n: AppNotification) => ['post', 'short', 'vision', 'story', 'comment'].includes(n.targetType ?? '');
const postIdOf = (n: AppNotification): string | null => n.data?.postId ?? (n.targetType === 'comment' ? null : isPost(n) ? n.targetId : null);
function linkOf(n: AppNotification): string | null {
  const post = postIdOf(n);
  if (post) return n.targetType === 'vision' ? `/vision/${post}` : n.targetType === 'short' ? `/shorts?id=${post}` : `/post/${post}`;
  switch (n.targetType) {
    case 'community': return n.targetId && `/communities/${n.targetId}`;
    case 'event': return n.targetId && `/events/${n.targetId}`;
    case 'debate': return n.targetId && `/debates/${n.targetId}`;
    case 'hashtag': return n.targetId && `/hashtag/${encodeURIComponent(n.targetId.replace(/^#/, ''))}`;
    default: return n.actor ? `/u/${n.actor.username}` : null;
  }
}
function badgeOf(type: string, c: Palette): { icon: LucideIcon | null; color: string } {
  if (type === 'like' || type === 'comment_like' || type.includes('react')) return { icon: null, color: c.like };
  const m: Record<string, [LucideIcon, string]> = {
    comment: [MessageCircle, c.primary], reply: [CornerUpLeft, c.primary], follow: [UserPlus, c.primary], follow_request: [UserPlus, c.primary], follow_accepted: [UserCheck, '#067647'],
    share: [Send, '#0B6E99'], repost: [Repeat2, '#067647'], mention: [AtSign, c.primary], tag: [AtSign, c.primary], community: [Users, c.primary],
  };
  const [icon, color] = m[type] ?? [Bell, c.primary];
  return { icon, color };
}
/** The server writes the actor's name into the text. The row shows the username in bold, so take the name off the front. */
function textOf(n: AppNotification) {
  const a = n.actor; if (!a) return n.body || n.title;
  for (const name of [a.name, a.username, 'Someone']) if (name && n.body?.startsWith(`${name} `)) return n.body.slice(name.length + 1);
  return n.body || n.title;
}
function groupOf(iso: string) {
  const d = new Date(iso); const day = new Date(); day.setHours(0, 0, 0, 0);
  const days = Math.ceil((day.getTime() - d.getTime()) / 86_400_000);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? 'This week' : 'Earlier';
}

export default function NotificationsScreen() {
  const { c } = useTheme(); const router = useRouter();
  const status = useAuth((s) => s.status); const authed = status === 'authed';
  const [filter, setFilter] = useState<Filter>('all');
  // Reading or deleting rows shortens the server's list, so later pages start earlier than the row count suggests.
  const gone = useRef<Record<Filter, number>>({ all: 0, unread: 0 });
  const q = useOffsetList<AppNotification>(['notifications', filter], async ({ limit, offset }) => {
    if (!offset) gone.current[filter] = 0;
    const r = await api.notifications.list({ limit, offset: Math.max(0, offset - gone.current[filter]), ...(filter === 'unread' ? { unreadOnly: true } : {}) });
    queryClient.setQueryData(['unread'], r.unreadCount);
    return { items: r.notifications, hasMore: r.notifications.length >= limit };
  }, { limit: LIMIT, enabled: authed });
  const unread = useQuery({ queryKey: ['unread'], queryFn: async () => (await api.notifications.unread()).unreadCount, enabled: authed, staleTime: Infinity }).data ?? 0;

  const readAll = useMutation({
    mutationFn: api.notifications.readAll,
    onMutate: () => { patchLists((l) => l.map((n) => ({ ...n, isRead: true }))); setUnread(() => 0); },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['notifications', 'unread'] }); toast.success('All notifications marked as read.'); },
    onError: (e) => { resync(); toast.error(errorMessage(e)); },
  });
  const read = (n: AppNotification) => {
    if (n.isRead) return;
    gone.current.unread++;
    patchLists((l) => l.map((x) => (x.id === n.id ? { ...x, isRead: true } : x))); setUnread((v) => v - 1);
    void api.notifications.read(n.id).catch(resync);
  };
  const remove = (n: AppNotification) => {
    gone.current.all++; if (!n.isRead) { gone.current.unread++; setUnread((v) => v - 1); }
    patchLists((l) => l.filter((x) => x.id !== n.id));
    void api.notifications.remove(n.id).then(() => toast.success('Notification deleted.'), (e) => { resync(); toast.error(errorMessage(e)); });
  };

  if (status === 'guest') return <Page title="Notifications"><Empty icon={Lock} title="Log in to see your notifications" body="Likes, comments and new followers show up here." action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} /></Page>;
  let last = '';
  return (
    <Page title="Notifications" bare right={<View style={{ flexDirection: 'row', gap: 8 }}>
      <IconButton label="Mark all as read" bg={c.elevated} disabled={!unread || readAll.isPending} onPress={() => readAll.mutate()} icon={<CheckCheck size={19} color={c.primaryText} />} />
      <IconButton label="Notification settings" bg={c.elevated} onPress={() => router.push('/settings/notifications' as any)} icon={<Settings size={19} color={c.text} />} />
    </View>}>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 }}>
        <Chip label="All" active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label={unread ? `Unread (${unread > 99 ? '99+' : unread})` : 'Unread'} active={filter === 'unread'} onPress={() => { if (filter !== 'unread') void queryClient.invalidateQueries({ queryKey: ['notifications', 'unread'] }); setFilter('unread'); }} />
      </View>
      {authed ? <Requests /> : null}
      {q.isPending ? <Loading /> : q.isError && !q.items.length ? <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        : !q.items.length ? (filter === 'unread' ? <Empty icon={Check} title="You are all caught up" body="New activity will show up here." action={{ label: 'See all', onPress: () => setFilter('all') }} /> : <Empty icon={BellOff} title="No notifications yet" body="When people like, comment or follow you, you will see it here." action={{ label: 'Explore INFLIQ', onPress: () => router.push('/explore' as any) }} />)
        : (<>
          <RefreshShine on={q.isRefetching} />
          {q.items.map((n, i) => { const g = groupOf(n.createdAt); const head = g !== last; last = g; return <React.Fragment key={n.id}>{head ? <View style={{ paddingHorizontal: 16 }}><SectionTitle>{g}</SectionTitle></View> : null}<Once name="iq-settle" delay={i < 10 ? i * 45 : 0}><Item n={n} onRead={() => read(n)} onDelete={() => remove(n)} /></Once></React.Fragment>; })}
          {q.isFetchNextPageError ? <ErrorState error={q.error} onRetry={() => void q.fetchNextPage()} /> : <LoadMore enabled={q.hasNextPage} loading={q.isFetchingNextPage} onReach={() => void q.fetchNextPage()} />}
        </>)}
    </Page>
  );
}

function Item({ n, onRead, onDelete }: { n: AppNotification; onRead: () => void; onDelete: () => void }) {
  const { c } = useTheme(); const { isMobile } = useLayout(); const { ref, near } = useInView();
  const [menu, setMenu] = useState(false);
  const postId = postIdOf(n); const follow = n.type === 'follow' || n.type === 'follow_accepted';
  // The notification has no picture, so read the post once and only when the row is close to the screen.
  const post = useQuery({ queryKey: ['notification-post', postId], queryFn: async () => { const { post: p } = await api.posts.get(postId!); return { id: p.id, type: p.type, caption: p.caption, thumb: mediaThumb(p), video: p.media?.[0]?.kind === 'video' }; }, enabled: !!postId && near, staleTime: Infinity, retry: false }).data;
  const href = post ? postHref(post) : linkOf(n); const b = badgeOf(n.type, c); const text = textOf(n);
  const body = (<>
    <View>
      {n.actor ? <Avatar user={n.actor} size={48} /> : <View style={{ width: 48, height: 48, borderRadius: 48, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><LogoMark size={24} color={c.primaryText} /></View>}
      <View style={{ position: 'absolute', right: -4, bottom: -2, width: 23, height: 23, borderRadius: 23, borderWidth: 2, borderColor: n.isRead ? c.bg : c.primarySoft, backgroundColor: b.color, alignItems: 'center', justifyContent: 'center' }}>{b.icon ? <b.icon size={11} color="#fff" strokeWidth={2.6} /> : <FingerHeartIcon size={12} color="#fff" />}</View>
    </View>
    <View style={{ flex: 1, minWidth: 0 }}>
      <T size={14} numberOfLines={3} style={{ overflowWrap: 'anywhere' } as any}>{n.actor ? <T size={14} weight="bold">{n.actor.username} </T> : n.title && n.title !== text ? <T size={14} weight="bold">{n.title} </T> : null}{text}</T>
      <T size={12.5} tone={n.isRead ? 'secondary' : 'primary'} weight={n.isRead ? 'regular' : 'semibold'}>{timeAgo(n.createdAt)}{n.isRead ? '' : ' · New'}</T>
    </View>
    {post?.thumb ? <View style={{ width: 48, height: 48, borderRadius: 10, overflow: 'hidden' }}><Img uri={post.thumb} alt={post.caption || 'Your post'} style={{ width: 48, height: 48 }} />{post.video ? <View style={{ position: 'absolute', right: 4, top: 4 }}><Play size={12} color="#fff" fill="#fff" /></View> : null}</View> : null}
  </>);
  const st = { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11, paddingLeft: 16, borderRadius: 14 } as const;
  return (
    <View ref={ref} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 8, backgroundColor: n.isRead ? 'transparent' : c.primarySoft, borderRadius: isMobile ? 0 : 16, marginBottom: 2 }}>
      {href ? <Tap href={href} hover={n.isRead ? undefined : false} onPress={onRead} style={st}>{body}</Tap> : <Tap hover={false} disabled={n.isRead} onPress={onRead} style={[st, { opacity: 1, cursor: 'default' } as any]}>{body}</Tap>}
      {follow && n.actor ? <FollowButton userId={n.actor.id} username={n.actor.username} /> : null}
      <IconButton label="Notification options" size={36} onPress={() => setMenu(true)} icon={<Ellipsis size={18} color={c.muted} />} />
      {menu ? <MenuDialog open onClose={() => setMenu(false)} items={[!n.isRead && { label: 'Mark as read', icon: Check, onPress: onRead }, { label: 'Delete notification', icon: Trash2, danger: true, onPress: onDelete }]} /> : null}
    </View>
  );
}

function Requests() {
  const me = useAuth((s) => s.me); const [all, setAll] = useState(false);
  const q = useQuery({ queryKey: ['follow-requests'], queryFn: api.social.incoming });
  const act = useMutation({
    mutationFn: ({ id, ok }: { id: string; name: string; ok: boolean }) => (ok ? api.social.accept(id) : api.social.reject(id)),
    onSuccess: (_r, v) => {
      queryClient.setQueryData<Awaited<ReturnType<typeof api.social.incoming>>>(['follow-requests'], (d) => d && { ...d, count: Math.max(0, d.count - 1), requests: d.requests.filter((x) => x.id !== v.id) });
      if (v.ok && me) void queryClient.invalidateQueries({ queryKey: ['stats', me.id] });
      toast.success(v.ok ? `@${v.name} now follows you.` : 'Request declined.');
    },
    onError: (e) => { void q.refetch(); toast.error(errorMessage(e)); },
  });
  const list = (q.data?.requests ?? []).filter((r) => r.requester);
  if (!list.length) return null;
  return (
    <View style={{ paddingHorizontal: 16 }}>
      <SectionTitle right={list.length > 3 ? <Button title={all ? 'Show less' : `See all ${list.length}`} size="sm" variant="ghost" onPress={() => setAll(!all)} /> : undefined}>Follow requests</SectionTitle>
      {(all ? list : list.slice(0, 3)).map((r) => {
        const u = r.requester!; const mine = act.isPending && act.variables.id === r.id;
        return <UserRow key={r.id} user={u} subtitle={[u.name, timeAgo(r.created_at)].filter(Boolean).join(' · ')} right={<View style={{ flexDirection: 'row', gap: 8 }}><Button title="Accept" size="sm" loading={mine && act.variables.ok} disabled={act.isPending} onPress={() => act.mutate({ id: r.id, name: u.username, ok: true })} /><Button title="Decline" size="sm" variant="secondary" loading={mine && !act.variables.ok} disabled={act.isPending} onPress={() => act.mutate({ id: r.id, name: u.username, ok: false })} /></View>} />;
      })}
    </View>
  );
}
const Loading = () => <View aria-label="Loading" style={{ paddingHorizontal: 16, paddingTop: 20, gap: 22 }}>{Array.from({ length: 8 }, (_, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Skeleton w={48} h={48} r={48} /><View style={{ flex: 1, gap: 8 }}><Skeleton w={i % 2 ? '70%' : '55%'} /><Skeleton w="15%" h={11} /></View><Skeleton w={48} h={48} r={10} /></View>)}</View>;
