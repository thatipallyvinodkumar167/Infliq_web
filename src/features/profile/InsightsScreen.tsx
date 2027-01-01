import React, { Suspense, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueries, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { BarChart3, CircleDashed, Eye, Images, Sparkles, UsersRound, type LucideIcon } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import type { Me, Post } from '@/api/types';
import { useAuth } from '@/auth/store';
import { useLayout, useTheme } from '@/theme';
import { Button, Card, Dialog, Empty, ErrorState, Page, SectionTitle, Skeleton, T, toast } from '@/ui';
import { TopPostsChart, type TopRow } from './TopPostsChart';

const PostInsights = lazy(() => import('./PostInsights'));
const TILE_MIN = 'repeat(auto-fit, minmax(150px, 1fr))';

export default function InsightsScreen() {
  const { status, me } = useAuth(); const router = useRouter();
  return (
    <Page title="Insights" subtitle="Totals since you joined INFLIQ." width={860}>
      {status === 'guest' ? <Empty icon={BarChart3} title="Log in to see your insights" body="See how your posts and stories are doing." action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} />
        : status === 'loading' ? <Loading /> : <Body me={me} />}
    </Page>
  );
}

function Loading() {
  return <View style={{ gap: 22 }}><View style={{ display: 'grid', gridTemplateColumns: TILE_MIN, gap: 12 } as any}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={104} r={20} />)}</View><Skeleton h={320} r={20} /></View>;
}

function Body({ me }: { me: Me | null }) {
  const q = useQuery({ queryKey: ['analytics', 'overview'], queryFn: async () => (await api.analytics.overview()).analytics });
  const top = q.data?.topPosts ?? [];
  const posts = useQueries({ queries: top.map((p) => ({ queryKey: ['post', p.id], queryFn: () => api.posts.get(p.id), retry: 0 })) });
  const [open, setOpen] = useState<TopRow | null>(null);
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const a = q.data;
  const rows: TopRow[] = top.map((p, i) => {
    const d = posts[i]?.data as { post?: Post } | Post | undefined; const post = d && 'post' in d ? d.post : (d as Post | undefined);
    return { id: p.id, type: p.type, views: Number(p.views_count) || 0, createdAt: p.created_at, post, loading: !!posts[i]?.isPending };
  });
  return (
    <View>
      {me?.accountType === 'personal' ? <AccountTypePrompt /> : null}
      <View style={{ display: 'grid', gridTemplateColumns: TILE_MIN, gap: 12 } as any}>
        <Tile icon={Eye} label="Total views" value={a.totalViews} /><Tile icon={UsersRound} label="Accounts reached" value={a.uniqueAccountsReached} />
        <Tile icon={Images} label="Posts" value={a.totalPosts} /><Tile icon={CircleDashed} label="Stories" value={a.totalStories} />
      </View>
      <T size={13} tone="secondary" style={{ marginTop: 10 }}>Accounts reached counts each signed-in viewer once. Posts include Shorts, Vision and notes.</T>
      <SectionTitle>Most viewed</SectionTitle>
      {rows.some((r) => r.views > 0) ? <TopPostsChart rows={rows} onOpen={setOpen} />
        : <Card><Empty icon={BarChart3} title="No views yet" body="Once people see your posts, the five with the most views appear here." /></Card>}
      {open ? <Suspense fallback={null}><PostInsights row={open} onClose={() => setOpen(null)} /></Suspense> : null}
    </View>
  );
}

const full = new Intl.NumberFormat(); const short = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
function Tile({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number }) {
  const { c } = useTheme(); const { isMobile } = useLayout();
  return (
    <Card pad={isMobile ? 14 : 18}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>{isMobile ? null : <Icon size={16} color={c.text2} />}<T size={13.5} tone="secondary" numberOfLines={1}>{label}</T></View>
      <T size={isMobile ? 26 : 30} weight="semibold" aria-label={full.format(value)} style={{ marginTop: 8 }}>{value < 10_000 ? full.format(value) : short.format(value)}</T>
    </Card>
  );
}

function AccountTypePrompt() {
  const { c } = useTheme(); const [open, setOpen] = useState(false);
  const m = useMutation({
    mutationFn: (t: 'creator' | 'business') => api.users.setAccountType(t),
    onSuccess: (_r, t) => {
      const { me } = useAuth.getState(); if (me) useAuth.setState({ me: { ...me, accountType: t } });
      setOpen(false); toast.success(t === 'creator' ? 'You now have a creator account' : 'You now have a business account');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14, backgroundColor: c.primarySoft, borderRadius: 20, padding: 16, marginBottom: 16 }}>
      <Sparkles size={22} color={c.primaryText} />
      <View style={{ flex: 1, minWidth: 200 }}><T weight="semibold">Creating for an audience?</T><T size={14} tone="secondary">Switch to a creator or business account to show a label on your profile.</T></View>
      <Button size="sm" title="Choose account type" onPress={() => setOpen(true)} />
      <Dialog open={open} onClose={() => setOpen(false)} title="Choose account type" width={420}>
        <T tone="secondary">Your profile shows the label you choose. You can change it later in Settings.</T>
        <Button full title="Creator" loading={m.isPending && m.variables === 'creator'} disabled={m.isPending} onPress={() => m.mutate('creator')} />
        <Button full variant="secondary" title="Business" loading={m.isPending && m.variables === 'business'} disabled={m.isPending} onPress={() => m.mutate('business')} />
      </Dialog>
    </View>
  );
}
