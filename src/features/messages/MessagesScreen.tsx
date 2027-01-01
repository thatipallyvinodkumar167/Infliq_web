import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Lock, MessageCircle, Search, SearchX, UserPlus, Users } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import type { UserSummary } from '@/api/types';
import { useAuth } from '@/auth/store';
import { plural } from '@/lib/format';
import { useLayout, useTheme } from '@/theme';
import { Empty, ErrorState, Field, Img, LoadMore, Page, Skeleton, T, Tabs, Tap, UserRow } from '@/ui';

export default function MessagesScreen() {
  const { c } = useTheme(); const { isMobile } = useLayout(); const router = useRouter();
  const { status, me } = useAuth();
  const [tab, setTab] = useState<'people' | 'communities'>('people');
  return (
    <Page title="Messages">
      <View style={{ flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'center', gap: 18, borderRadius: 24, backgroundColor: c.primarySoft, padding: isMobile ? 20 : 28, marginBottom: 20 }}>
        <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}><MessageCircle size={30} color={c.onPrimary} /></View>
        <View style={{ flex: isMobile ? undefined : 1, gap: 4 }}>
          <T size={13} weight="semibold" tone="primary">Coming soon</T>
          <T size={20} weight="bold" role="heading" aria-level={2}>Direct messages are on the way</T>
          <T size={14}>Private chats and calls are not available yet. For now, reach people through their profile or talk in your communities.</T>
        </View>
      </View>
      {status === 'guest' ? <Empty icon={Lock} title="Log in to see your people" body="Find who you follow and the communities you joined." action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} /> : (<>
        <Tabs value={tab} onChange={setTab} tabs={[{ key: 'people', label: 'People you follow' }, { key: 'communities', label: 'Communities' }]} />
        <View style={{ paddingTop: 16 }}>{!me ? <Rows /> : tab === 'people' ? <People id={me.id} /> : <Communities />}</View>
      </>)}
    </Page>
  );
}

const Rows = () => <View aria-label="Loading" style={{ gap: 18 }}>{[0, 1, 2, 3, 4, 5].map((i) => <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Skeleton w={44} h={44} r={44} /><View style={{ flex: 1, gap: 7 }}><Skeleton w="38%" /><Skeleton w="25%" h={11} /></View></View>)}</View>;

function People({ id }: { id: string }) {
  const router = useRouter(); const [q, setQ] = useState(''); const term = q.trim().toLowerCase();
  const l = useOffsetList<UserSummary>(['following', id, 'messages'], async (p) => ({ items: (await api.social.following(id, p)).following }), { limit: 30 });
  if (l.isPending) return <Rows />;
  if (l.isError && !l.items.length) return <ErrorState error={l.error} onRetry={() => void l.refetch()} />;
  if (!l.items.length) return <Empty icon={UserPlus} title="You are not following anyone yet" body="Follow people and they will show up here." action={{ label: 'Find people', onPress: () => router.push('/explore' as any) }} />;
  const shown = term ? l.items.filter((u) => `${u.username} ${u.name}`.toLowerCase().includes(term)) : l.items;
  return (
    <View style={{ gap: 6 }}>
      <Field label="Search people you follow" icon={Search} placeholder="Name or username" value={q} onChangeText={setQ} autoCapitalize="none" />
      <View style={{ height: 6 }} />
      {shown.map((u) => <UserRow key={u.id} user={u} />)}
      {/* While searching, keep loading pages until every followed account has been checked. */}
      {!shown.length && !l.hasNextPage ? <Empty icon={SearchX} title="No one matches that" body="Check the spelling and try again." /> : null}
      <LoadMore enabled={l.hasNextPage && !l.isError} loading={l.isFetchingNextPage} onReach={() => void l.fetchNextPage()} />
    </View>
  );
}

function Communities() {
  const { c } = useTheme(); const router = useRouter();
  const q = useQuery({ queryKey: ['communities', 'mine'], queryFn: api.communities.mine });
  if (q.isPending) return <Rows />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.communities.length) return <Empty icon={Users} title="No communities yet" body="Join one to share posts and comments with people who care about the same things." action={{ label: 'Browse communities', onPress: () => router.push('/communities' as any) }} />;
  return q.data.communities.map((m) => (
    <Tap key={m.id} href={`/communities/${m.id}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, marginHorizontal: -10, borderRadius: 16 }}>
      {m.iconUrl ? <Img uri={m.iconUrl} alt="" style={{ width: 48, height: 48, borderRadius: 16 }} /> : <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Users size={22} color={c.primaryText} /></View>}
      <View style={{ flex: 1, minWidth: 0 }}><T weight="semibold" numberOfLines={1}>{m.name}</T><T size={13} tone="secondary" numberOfLines={1}>{[plural(m.membersCount ?? 0, 'member'), m.category].filter(Boolean).join(' · ')}</T></View>
      <ChevronRight size={18} color={c.muted} />
    </Tap>
  ));
}
