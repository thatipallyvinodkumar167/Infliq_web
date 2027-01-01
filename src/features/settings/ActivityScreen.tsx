import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Activity, Bookmark, Heart, MessageCircle, type LucideIcon } from 'lucide-react-native';
import { http } from '@/api/client';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import type { Post } from '@/api/types';
import { useLayout, useTheme } from '@/theme';
import { Empty, ErrorState, GridSkeleton, LoadMore, PostGrid, SectionTitle, T, Tabs, Tap } from '@/ui';
import { Group, RowsSkeleton, SettingsPage } from './parts';

const TABS = [{ key: 'history', label: 'History' }, { key: 'likes', label: 'Likes' }, { key: 'time', label: 'Time spent' }] as const;
type Tab = (typeof TABS)[number]['key'];
export default function ActivityScreen() {
  const router = useRouter(); const p = useLocalSearchParams<{ view?: string }>().view as Tab;
  const tab = TABS.some((t) => t.key === p) ? p : 'history';
  return (
    <SettingsPage title="Your activity" subtitle="Only you can see this.">
      <Tabs tabs={[...TABS]} value={tab} onChange={(view) => router.setParams({ view })} />
      <View style={{ paddingTop: 18 }}>{tab === 'history' ? <History /> : tab === 'likes' ? <Likes /> : <TimeSpent />}</View>
    </SettingsPage>
  );
}

type Row = { post_id: string; created_at: string; id?: string; body?: string };
type Raw = { recentLikes?: Row[]; recentComments?: Row[]; recentSaves?: Row[] };
const KINDS: Record<'like' | 'comment' | 'save', { icon: LucideIcon; text: string }> = { like: { icon: Heart, text: 'You liked a post' }, comment: { icon: MessageCircle, text: 'You commented' }, save: { icon: Bookmark, text: 'You saved a post' } };
const dayName = (iso: string) => {
  const d = new Date(iso), start = new Date(); start.setHours(0, 0, 0, 0);
  const days = Math.ceil((start.getTime() - d.getTime()) / 86_400_000);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== start.getFullYear() ? { year: 'numeric' } : {}) });
};
function History() {
  const { c } = useTheme();
  const q = useQuery({ queryKey: ['activity'], queryFn: async () => (await api.engage.activity()).activity as unknown as Raw });
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return <RowsSkeleton />;
  const tag = (kind: keyof typeof KINDS, l?: Row[]) => (l ?? []).map((r) => ({ ...r, kind }));
  const all = [...tag('like', q.data.recentLikes), ...tag('comment', q.data.recentComments), ...tag('save', q.data.recentSaves)].sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (!all.length) return <Empty icon={Activity} title="Nothing here yet" body="Posts you like, save or comment on will show up here." />;
  const days = new Map<string, typeof all>();
  all.forEach((r) => { const k = dayName(r.created_at); days.set(k, [...(days.get(k) ?? []), r]); });
  return (
    <View style={{ gap: 22 }}>
      {[...days].map(([day, rows]) => (
        <View key={day} style={{ gap: 8 }}>
          <T size={14} weight="semibold" tone="secondary" role="heading" aria-level={2}>{day}</T>
          <Group>{rows.map((r, i) => { const k = KINDS[r.kind]; return (
            <Tap key={`${r.kind}${r.id ?? r.post_id}`} href={`/post/${r.post_id}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 13, borderBottomWidth: i === rows.length - 1 ? 0 : 1, borderColor: c.hairline }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><k.icon size={18} color={c.primaryText} /></View>
              <View style={{ flex: 1, minWidth: 0 }}><T weight="medium">{k.text}</T>{r.body ? <T size={13.5} tone="secondary" numberOfLines={2}>{r.body}</T> : null}</View>
              <T size={13} tone="secondary">{new Date(r.created_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</T>
            </Tap>); })}</Group>
        </View>
      ))}
    </View>
  );
}

function Likes() {
  const { isMobile } = useLayout();
  // Deleted posts are filtered out of a page after it is cut, so a slightly short page is not the last one.
  const q = useOffsetList<Post>(['feed', 'liked'], async (p) => { const { posts } = await http.get<{ posts: Post[] }>('/engagement/liked', p); return { items: posts, hasMore: posts.length >= 12 }; }, { limit: 24 });
  if (q.error && !q.items.length) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (q.isPending) return <GridSkeleton columns={isMobile ? 2 : 3} />;
  if (!q.items.length) return <Empty icon={Heart} title="No liked posts yet" body="When you like a post, it is kept here so you can find it again." />;
  return <><PostGrid posts={q.items} columns={isMobile ? 2 : 3} /><LoadMore enabled={q.hasNextPage} loading={q.isFetchingNextPage} onReach={() => void q.fetchNextPage()} /></>;
}

const spoken = (s: number) => { const m = Math.round(s / 60), h = Math.floor(m / 60); return s > 0 && m === 0 ? 'under 1 min' : h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
function TimeSpent() {
  const { c } = useTheme(); const [over, setOver] = useState<number | null>(null);
  const q = useQuery({ queryKey: ['timeSpent'], queryFn: () => api.users.timeSpent(), staleTime: 30_000 });
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return <RowsSkeleton rows={3} />;
  const by = new Map(q.data.daily.map((d) => [String(d.day).slice(0, 10), Number(d.seconds)]));
  // The server buckets by UTC day and leaves out days with no use.
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 86_400_000); return { date: d, seconds: by.get(d.toISOString().slice(0, 10)) ?? 0 }; });
  const total = days.reduce((a, d) => a + d.seconds, 0); const max = Math.max(...days.map((d) => d.seconds));
  const peak = days.findIndex((d) => d.seconds === max && max > 0); const lit = over ?? peak; const H = 170;
  const stat = (label: string, value: string) => <View style={{ flex: 1 }}><T size={26} weight="bold">{value}</T><T size={13.5} tone="secondary">{label}</T></View>;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 20 }}>{stat('Daily average', spoken(total / 7))}{stat('Last 7 days', spoken(total))}</View>
      <SectionTitle>Time per day</SectionTitle>
      <View role="list" aria-label="Time on INFLIQ, last 7 days" style={{ flexDirection: 'row' }}>
        {days.map((d, i) => {
          const label = i === 6 ? 'Today' : d.date.toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' });
          return (
            <View key={i} role="listitem" tabIndex={0} aria-label={`${d.date.toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' })}: ${spoken(d.seconds)}`} onPointerEnter={() => setOver(i)} onPointerLeave={() => setOver(null)} onFocus={() => setOver(i)} onBlur={() => setOver(null)} style={{ flex: 1, alignItems: 'center' }}>
              <View style={{ height: H + 26, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: 1, borderColor: c.border }}>
                {lit === i ? <T size={12.5} weight="semibold" align="center" style={{ marginBottom: 6 }}>{spoken(d.seconds)}</T> : null}
                {d.seconds > 0 ? <View style={{ width: 24, height: Math.max(4, (d.seconds / max) * (H - 14)), borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: c.primaryText, opacity: over === null || over === i ? 1 : 0.45 }} /> : null}
              </View>
              <T size={13} tone="secondary" weight={i === 6 ? 'semibold' : 'regular'} style={{ marginTop: 8 }}>{label}</T>
            </View>
          );
        })}
      </View>
      {total === 0 ? <T size={14} tone="secondary" align="center" style={{ marginTop: 12 }}>No time recorded in the last 7 days.</T> : null}
    </View>
  );
}
