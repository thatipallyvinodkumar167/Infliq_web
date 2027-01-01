import React, { Suspense, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays, Check, Ellipsis, Flag, Globe, Lock, MapPin, MessagesSquare, Pencil, Share2, ShieldAlert, ShieldCheck, Tag, Trash2, UserMinus, UserPlus, Users, X } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { ApiError, errorMessage } from '@/api/client';
import { queryClient, useOffsetList } from '@/api/query';
import type { Community, UserSummary } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { PostCard } from '@/features/feed/PostCard';
import { ReportDialog } from '@/features/feed/ReportDialog';
import { plural, timeAgo, longDate } from '@/lib/format';
import { storage } from '@/lib/storage';
import { useLayout, useTheme } from '@/theme';
import { Avatar, Button, Card, Confirm, Empty, ErrorState, IconButton, LoadMore, MenuDialog, Page, Row, Skeleton, T, Tabs, toast, UserRow } from '@/ui';
import { shareLink } from '@/lib/share';
import { isMod, patchCommunity, useIsOwner } from './lib';
import { Badge, BookmarkButton, CommunityIcon, Cover, JoinButton } from './parts';

const CommunityForm = lazy(() => import('./CommunityForm'));
type Tab = 'posts' | 'members' | 'requests' | 'about';

export default function CommunityScreen() {
  const { id, tab: t } = useLocalSearchParams<{ id: string; tab?: string }>(); const router = useRouter(); const status = useAuth((s) => s.status);
  const f = useQuery({ queryKey: ['communities', 'detail', id], queryFn: () => api.communities.get(id), enabled: status !== 'loading' });
  const g = f.data?.community;
  useEffect(() => { document.title = `${g?.name ?? 'Community'} · INFLIQ`; }, [g?.name]);
  if (f.isPending) return <HeaderSkeleton />;
  if (!g) return <Page title="Community" back>{f.error instanceof ApiError && f.error.status === 404 ? <Empty icon={Users} title="This community is not available" body="It may have been deleted, or the link is wrong." action={{ label: 'Discover communities', onPress: () => router.replace('/communities' as any) }} /> : <ErrorState error={f.error} onRetry={() => void f.refetch()} />}</Page>;
  return <Loaded key={g.id} g={g} tab={t} />;
}

function Loaded({ g, tab: t }: { g: Community; tab?: string }) {
  const { c } = useTheme(); const { isMobile } = useLayout(); const router = useRouter(); const gate = useGate(); const owner = useIsOwner(g); const mod = owner || isMod(g);
  const [ok, setOk] = useState(() => !g.is_nsfw || g.isMember || storage.get(`adult.${g.id}`) === '1');
  const [menu, setMenu] = useState(false); const [report, setReport] = useState(false); const [edit, setEdit] = useState(false); const [ask, setAsk] = useState(false);
  const tab: Tab = t === 'members' || t === 'about' || (t === 'requests' && mod && g.is_private) ? t : 'posts';
  const canRead = !g.is_private || g.isMember || owner; const back = () => (router.canGoBack() ? router.back() : router.replace('/communities' as any));
  const requests = useQuery({ queryKey: ['communities', 'requests', g.id], queryFn: () => api.communities.requests(g.id), enabled: mod && g.is_private });
  const waiting = requests.data?.requests.length ?? 0;
  const del = useMutation({
    mutationFn: () => api.communities.remove(g.id),
    onSuccess: () => { toast.success('Community deleted'); router.replace('/communities' as any); queryClient.removeQueries({ queryKey: ['communities', 'detail', g.id] }); void queryClient.invalidateQueries({ queryKey: ['communities'], refetchType: 'active' }); },
    onError: (e) => { setAsk(false); toast.error(errorMessage(e)); },
  });
  if (!ok) return (
    <Page back title={g.name} width={560}>
      <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 44 }}>
        <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><ShieldAlert size={34} color={c.primaryText} /></View>
        <T size={21} weight="bold" align="center">This community is for adults</T>
        <T tone="secondary" align="center" style={{ maxWidth: 380 }}>It may contain content that is not suitable for people under 18. Confirm your age to continue.</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 8 }}><Button title="Go back" variant="secondary" onPress={back} /><Button title="I am 18 or older" onPress={() => { storage.set(`adult.${g.id}`, '1'); setOk(true); }} /></View>
      </Card>
    </Page>
  );
  const tabs: { key: Tab; label: string }[] = [{ key: 'posts', label: 'Posts' }, { key: 'members', label: 'Members' }, ...(mod && g.is_private ? [{ key: 'requests' as const, label: waiting ? `Requests (${waiting})` : 'Requests' }] : []), { key: 'about', label: 'About' }];
  const glass = 'rgba(8,8,20,0.55)';
  return (
    <Page width={900} bare>
      <View style={{ borderRadius: isMobile ? 0 : 24, overflow: 'hidden', marginTop: isMobile ? -12 : 0 }}>
        <Cover c={g} height={isMobile ? 176 : 260} />
        <LinearGradient colors={['rgba(8,8,20,0.45)', 'rgba(8,8,20,0)']} style={[StyleSheet.absoluteFill, { height: 90 }]} />
        <View style={{ position: 'absolute', left: 14, right: 14, top: 14, flexDirection: 'row', gap: 8 }}>
          <IconButton label="Go back" bg={glass} onPress={back} icon={<ArrowLeft size={19} color="#fff" />} /><View style={{ flex: 1 }} />
          <IconButton label="Share community" bg={glass} onPress={() => void shareLink(`/communities/${g.id}`, g.name)} icon={<Share2 size={18} color="#fff" />} />
          <IconButton label="More options" bg={glass} onPress={() => setMenu(true)} icon={<Ellipsis size={19} color="#fff" />} />
        </View>
      </View>
      <View style={{ paddingHorizontal: isMobile ? 16 : 24, marginTop: -46, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <CommunityIcon c={g} size={isMobile ? 84 : 104} border={c.bg} /><View style={{ flex: 1 }} />
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><BookmarkButton c={g} bg={c.elevated} />{owner ? <Button title="Edit" icon={Pencil} variant="secondary" onPress={() => setEdit(true)} /> : isMobile ? null : <JoinButton c={g} size="md" />}</View>
        </View>
        <View style={{ gap: 6 }}>
          <T size={isMobile ? 23 : 30} weight="bold" role="heading" aria-level={1}>{g.name}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <Badge icon={g.is_private ? <Lock size={12} color={c.text2} /> : <Globe size={12} color={c.text2} />}>{g.is_private ? 'Private' : 'Public'}</Badge>{g.category ? <Badge>{g.category}</Badge> : null}{g.is_nsfw ? <Badge>18+</Badge> : null}
            <T size={14} tone="secondary">{plural(g.membersCount, 'member')}</T>
          </View>
          {g.description ? <T tone="secondary" lh={22} numberOfLines={3} style={{ maxWidth: 680 }}>{g.description}</T> : null}
        </View>
        {isMobile && !owner ? <JoinButton c={g} size="md" full /> : null}
        <Tabs tabs={tabs} value={tab} onChange={(k) => router.setParams({ tab: k === 'posts' ? undefined : k } as any)} />
      </View>
      <View style={{ paddingHorizontal: isMobile ? 16 : 24, paddingTop: 20 }}>
        {tab === 'about' ? <About g={g} /> : tab === 'requests' ? <Requests g={g} q={requests} /> : !canRead ? <Empty icon={Lock} title="This community is private" body={g.joinStatus === 'pending' ? 'Your request is waiting for a moderator.' : 'Ask to join to see its posts and members.'} /> : tab === 'members' ? <Members g={g} owner={owner} mod={mod} /> : <Posts g={g} />}
      </View>
      <MenuDialog open={menu} onClose={() => setMenu(false)} items={[owner && { label: 'Edit community', icon: Pencil, onPress: () => setEdit(true) }, !owner && { label: 'Report community', icon: Flag, danger: true, onPress: () => gate('report this community', () => setReport(true)) }, owner && { label: 'Delete community', icon: Trash2, danger: true, onPress: () => setAsk(true) }]} />
      {edit ? <Suspense fallback={null}><CommunityForm community={g} onClose={() => setEdit(false)} /></Suspense> : null}
      <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={() => del.mutate()} loading={del.isPending} danger title={`Delete ${g.name}?`} body="The community and its member list will be deleted for everyone. This cannot be undone." action="Delete community" />
      <ReportDialog open={report} onClose={() => setReport(false)} targetType="community" targetId={g.id} />
    </Page>
  );
}

function Posts({ g }: { g: Community }) {
  const router = useRouter(); const share = () => router.push(`/create/post?communityId=${g.id}` as any);
  const f = useOffsetList(['feed', 'community', g.id], (p) => api.communities.posts(g.id, p).then((r) => ({ items: r.posts, hasMore: (r as { hasMore?: boolean }).hasMore })), { limit: 10 });
  if (f.isPending) return <View aria-busy style={{ gap: 20, maxWidth: 620, width: '100%', alignSelf: 'center' }}>{[0, 1].map((i) => <View key={i} style={{ gap: 12 }}><View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Skeleton w={40} h={40} r={40} /><Skeleton w="30%" /></View><Skeleton h={360} r={18} /></View>)}</View>;
  if (f.isError && !f.items.length) return <ErrorState error={f.error} onRetry={() => void f.refetch()} />;
  if (!f.items.length) return <Empty icon={MessagesSquare} title="No posts yet" body={g.isMember ? 'Posts shared with this community will appear here.' : 'Join to be here when the first post arrives.'} action={g.isMember ? { label: 'Share the first post', onPress: share } : undefined} />;
  return <View style={{ maxWidth: 620, width: '100%', alignSelf: 'center', gap: 16 }}>{g.isMember ? <Button title="Share a post" icon={Pencil} variant="soft" full onPress={share} /> : null}{f.items.map((p) => <PostCard key={p.id} post={p} />)}<LoadMore enabled={f.hasNextPage} loading={f.isFetchingNextPage} onReach={() => void f.fetchNextPage()} /></View>;
}

type Role = 'owner' | 'admin' | 'moderator' | 'member';
type Member = { id: string; role: Role; user: UserSummary | null };
const roleName: Record<Role, string> = { owner: 'Owner', admin: 'Admin', moderator: 'Moderator', member: 'Member' };
/** The API wraps the person: { role, joinedAt, user }. */
const toMember = (m: any): Member | null => { const user = m.user === undefined ? m : m.user; const id = user?.id ?? m.user_id ?? m.userId; return id ? { id: String(id), role: m.role ?? 'member', user } : null; };

function Members({ g, owner, mod }: { g: Community; owner: boolean; mod: boolean }) {
  const { c } = useTheme(); const me = useAuth((s) => s.me?.id); const [pick, setPick] = useState<Member | null>(null); const [kick, setKick] = useState<Member | null>(null);
  const key = ['communities', 'members', g.id];
  const f = useOffsetList(key, (p) => api.communities.members(g.id, p).then((r) => ({ items: (r.members as unknown[]).map(toMember).filter((m): m is Member => !!m), hasMore: (r as { hasMore?: boolean }).hasMore ?? r.members.length >= p.limit })), { limit: 30 });
  const role = useMutation({ mutationFn: (v: { m: Member; to: 'member' | 'moderator' | 'admin' }) => api.communities.setRole(g.id, v.m.id, v.to), onSuccess: (_, v) => { toast.success(`@${v.m.user?.username ?? 'Member'} is now ${v.to === 'member' ? 'a member' : v.to === 'admin' ? 'an admin' : 'a moderator'}`); void queryClient.invalidateQueries({ queryKey: key }); }, onError: (e) => toast.error(errorMessage(e)) });
  const remove = useMutation({ mutationFn: (m: Member) => api.communities.kick(g.id, m.id), onSuccess: () => { setKick(null); toast.success('Member removed'); patchCommunity(g.id, (x) => ({ membersCount: Math.max(0, x.membersCount - 1) })); void queryClient.invalidateQueries({ queryKey: key }); }, onError: (e) => { setKick(null); toast.error(errorMessage(e)); } });
  if (f.isPending) return <PeopleSkeleton />;
  if (f.isError && !f.items.length) return <ErrorState error={f.error} onRetry={() => void f.refetch()} />;
  if (!f.items.length) return <Empty icon={Users} title="No members to show" />;
  const roles: { to: 'admin' | 'moderator' | 'member'; label: string }[] = [{ to: 'admin', label: 'Make admin' }, { to: 'moderator', label: 'Make moderator' }, { to: 'member', label: 'Make regular member' }];
  return (
    <View style={{ maxWidth: 640, width: '100%' }}>
      {f.items.map((m) => {
        const staff = m.role !== 'member'; const manage = m.role !== 'owner' && m.id !== me && (owner || (mod && !staff));
        const right = <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{staff ? <Badge icon={<ShieldCheck size={12} color={c.text2} />}>{roleName[m.role]}</Badge> : null}{manage ? <IconButton size={36} label={`Manage ${m.user?.username ?? 'member'}`} onPress={() => setPick(m)} icon={<Ellipsis size={18} color={c.text2} />} /> : null}</View>;
        return m.user ? <UserRow key={m.id} user={m.user} right={right} /> : <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}><Avatar size={44} /><T tone="secondary" style={{ flex: 1 }}>Account unavailable</T>{right}</View>;
      })}
      <LoadMore enabled={f.hasNextPage} loading={f.isFetchingNextPage} onReach={() => void f.fetchNextPage()} />
      <MenuDialog open={!!pick} onClose={() => setPick(null)} items={pick ? [...(owner ? roles.filter((r) => r.to !== pick.role).map((r) => ({ label: r.label, icon: ShieldCheck, onPress: () => role.mutate({ m: pick, to: r.to }) })) : []), { label: 'Remove from community', icon: UserMinus, danger: true, onPress: () => setKick(pick) }] : []} />
      <Confirm open={!!kick} onClose={() => setKick(null)} onConfirm={() => kick && remove.mutate(kick)} loading={remove.isPending} danger title={`Remove @${kick?.user?.username ?? 'this member'}?`} body={g.is_private ? 'They will lose access until they ask to join again.' : 'They can join again, because this community is public.'} action="Remove" />
    </View>
  );
}

function Requests({ g, q }: { g: Community; q: { data?: { requests: any[] }; isPending: boolean; error: unknown; refetch: () => unknown } }) {
  const { c } = useTheme();
  const m = useMutation({
    mutationFn: (v: { id: string; yes: boolean }) => (v.yes ? api.communities.approve(g.id, v.id) : api.communities.rejectReq(g.id, v.id)),
    onSuccess: (_, v) => {
      toast.success(v.yes ? 'Request approved' : 'Request declined'); if (v.yes) patchCommunity(g.id, (x) => ({ membersCount: x.membersCount + 1 }));
      queryClient.setQueryData<{ requests: any[] }>(['communities', 'requests', g.id], (d) => d && { ...d, requests: d.requests.filter((r) => r.id !== v.id) }); void queryClient.invalidateQueries({ queryKey: ['communities', 'members', g.id] });
    },
    onError: (e) => { toast.error(errorMessage(e)); void q.refetch(); },
  });
  if (q.isPending) return <PeopleSkeleton />;
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const items = q.data?.requests ?? [];
  if (!items.length) return <Empty icon={UserPlus} title="No requests waiting" body="When someone asks to join, you can approve or decline them here." />;
  return (
    <View style={{ maxWidth: 640, width: '100%' }}>
      {items.map((r) => {
        const busy = m.isPending && m.variables?.id === r.id;
        const right = <View style={{ flexDirection: 'row', gap: 6 }}><Button size="sm" title="Approve" icon={Check} loading={busy && m.variables?.yes} disabled={busy} onPress={() => m.mutate({ id: r.id, yes: true })} /><IconButton size={34} bg={c.elevated} disabled={busy} label={`Decline ${r.user?.username ?? 'request'}`} onPress={() => m.mutate({ id: r.id, yes: false })} icon={<X size={17} color={c.text} />} /></View>;
        return r.user ? <UserRow key={r.id} user={r.user} subtitle={r.created_at ? `Asked ${timeAgo(r.created_at)}` : undefined} right={right} /> : <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}><Avatar size={44} /><T tone="secondary" style={{ flex: 1 }}>Account unavailable</T>{right}</View>;
      })}
    </View>
  );
}

function About({ g }: { g: Community }) {
  return (
    <View style={{ maxWidth: 640, width: '100%', gap: 16 }}>
      <Card><T weight="bold" size={16} style={{ marginBottom: 6 }}>About</T><T lh={23} tone="secondary">{g.description || 'No description yet.'}</T></Card>
      <Card pad={0}>
        <Row icon={g.is_private ? Lock : Globe} title={g.is_private ? 'Private' : 'Public'} body={g.is_private ? 'Only members can see posts and members' : 'Anyone can see posts and members'} />
        {g.category ? <Row icon={Tag} title="Category" value={g.category} /> : null}{g.location ? <Row icon={MapPin} title="Location" value={g.location} /> : null}
        <Row icon={CalendarDays} title="Created" value={longDate(g.created_at, 'short') || 'Unknown'} last />
      </Card>
    </View>
  );
}
const PeopleSkeleton = () => <View aria-busy style={{ gap: 18, maxWidth: 640 }}>{Array.from({ length: 6 }, (_, i) => <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Skeleton w={44} h={44} r={44} /><View style={{ flex: 1, gap: 8 }}><Skeleton w="40%" /><Skeleton w="25%" h={11} /></View></View>)}</View>;
const HeaderSkeleton = () => <Page width={900}><View aria-busy><Skeleton h={220} r={24} /><View style={{ paddingHorizontal: 20, marginTop: -44, gap: 12 }}><Skeleton w={100} h={100} r={30} /><Skeleton w="45%" h={26} /><Skeleton w="30%" /><Skeleton w="80%" /></View></View></Page>;
