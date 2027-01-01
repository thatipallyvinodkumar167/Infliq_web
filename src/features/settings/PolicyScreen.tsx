import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { ApiError } from '@/api/client';
import { api } from '@/api/endpoints';
import { useRouter } from 'expo-router';
import { Empty, ErrorState, SectionTitle, Skeleton, T } from '@/ui';
import { aboutQuery } from './HelpScreen';
import { Group, LinkRow, SettingsPage } from './parts';

export default function PolicyScreen() {
  return <Policy slug={String(useLocalSearchParams<{ slug: string }>().slug ?? '')} />;
}

export function Policy({ slug, children }: { slug: string; children?: React.ReactNode }) {
  const router = useRouter();
  const all = useQuery(aboutQuery);
  const q = useQuery({ queryKey: ['content', 'policy', slug], queryFn: () => api.content.policy(slug), staleTime: 60 * 60_000 });
  const p = q.data?.policy; const others = (all.data?.policies ?? []).filter((x) => x.slug !== slug);
  useEffect(() => { if (p) document.title = `${p.title} · INFLIQ`; }, [p]);
  if (q.error instanceof ApiError && q.error.status === 404) return <SettingsPage title="Policies"><Empty icon={FileText} title="We could not find that policy" action={{ label: 'See all policies', onPress: () => router.replace('/settings/about' as any) }} /></SettingsPage>;
  return (
    <SettingsPage title={p?.title ?? 'Policy'} subtitle={p?.subtitle}>
      {q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : !p ? <View style={{ gap: 12 }}>{[96, 100, 88, 94, 60].map((w) => <Skeleton key={w} w={`${w}%`} />)}</View> : (
        <View style={{ gap: 16 }}>
          <T size={13.5} tone="secondary">Version {p.version}. In effect from {new Date(p.effectiveDate).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}.</T>
          {p.content.split(/\n{2,}/).map((x, i) => <T key={i} size={16} lh={26} selectable>{x}</T>)}
        </View>
      )}
      {children}
      {others.length ? <><SectionTitle>Other policies</SectionTitle><Group>{others.map((x, i) => <LinkRow key={x.id} href={`/settings/policy/${x.slug}`} title={x.title} body={x.subtitle} last={i === others.length - 1} />)}</Group></> : null}
    </SettingsPage>
  );
}
