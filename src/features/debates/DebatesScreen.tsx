import React, { Suspense, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Clock, Lock, Plus, Vote } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import type { Debate } from '@/api/types';
import { useGate } from '@/auth/store';

import { radius, useLayout, useTheme } from '@/theme';
import { Button, Chip, Empty, ErrorState, Page, Skeleton, T, Tap } from '@/ui';
import { closesIn, isClosed, optionsOf } from './lib';

const DebateForm = lazy(() => import('./DebateForm'));
export default function DebatesScreen() {
  const router = useRouter(); const gate = useGate(); const { isMobile } = useLayout(); const [open, setOpen] = useState(false); const [filter, setFilter] = useState('all');
  const f = useQuery({ queryKey: ['debates', 'list'], queryFn: api.debates.list }); const all = f.data?.debates ?? [];
  const cats = useMemo(() => [...new Set(all.map((d) => d.category).filter((x): x is string => !!x))], [all]);
  const items = all.filter((d) => (filter === 'all' ? true : filter === 'open' ? !isClosed(d) : d.category === filter.slice(4)));
  const create = () => gate('start a debate', () => setOpen(true));
  return (
    <Page title="Debates" subtitle={isMobile ? undefined : 'Take a side and see where everyone stands'} width={760} right={<Button title={isMobile ? 'Start' : 'Start a debate'} icon={Plus} size={isMobile ? 'sm' : 'md'} onPress={create} />}>
      {all.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}><Chip label="All" active={filter === 'all'} onPress={() => setFilter('all')} /><Chip label="Open for voting" active={filter === 'open'} onPress={() => setFilter('open')} />{cats.map((x) => <Chip key={x} label={x[0].toUpperCase() + x.slice(1)} active={filter === `cat:${x}`} onPress={() => setFilter(`cat:${x}`)} />)}</ScrollView> : null}
      {f.isPending ? <View aria-busy style={{ gap: 14 }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={170} r={20} />)}</View> : f.isError && !f.data ? <ErrorState error={f.error} onRetry={() => void f.refetch()} />
        : items.length ? <View style={{ gap: 14 }}>{items.map((d) => <DebateCard key={d.id} d={d} />)}</View>
        : all.length ? <Empty icon={Vote} title="No debates match" action={{ label: 'Show all debates', onPress: () => setFilter('all') }} /> : <Empty icon={Vote} title="No debates yet" body="Ask a question people disagree on, and let the votes settle it." action={{ label: 'Start a debate', onPress: create }} />}
      {open ? <Suspense fallback={null}><DebateForm onClose={() => setOpen(false)} onDone={(d) => router.push(`/debates/${d.id}` as any)} /></Suspense> : null}
    </Page>
  );
}
function DebateCard({ d }: { d: Debate }) {
  const { c } = useTheme(); const closed = isClosed(d); const opts = optionsOf(d);
  return (
    <Tap href={`/debates/${d.id}`} aria-label={`Open debate: ${d.topic}`} style={{ borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.card, padding: 20, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T size={13} weight="bold" tone="primary" style={{ flex: 1 }}>{d.category ? d.category[0].toUpperCase() + d.category.slice(1) : 'General'}</T>{closed ? <Lock size={13} color={c.muted} /> : <Clock size={13} color={c.muted} />}<T size={13} tone="secondary">{closesIn(d)}</T></View>
      <T size={20} lh={27} weight="bold" numberOfLines={3}>{d.topic}</T>
      {d.description ? <T size={14} tone="secondary" numberOfLines={2}>{d.description}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>{opts.map((o) => <View key={o} style={{ borderRadius: 12, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12, paddingVertical: 6 }}><T size={13.5} weight="medium" numberOfLines={1}>{o}</T></View>)}</View>
      <T size={13} tone="secondary">Started {new Date(d.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}</T>
    </Tap>
  );
}
