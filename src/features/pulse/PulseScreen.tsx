import React, { Suspense, useEffect } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { lazy } from '@/lib/lazy';
import { useLayout } from '@/theme';
import { Page, Skeleton, Tabs } from '@/ui';

const GlobalPulse = lazy(() => import('./GlobalPulse'));
const VerifiedPulse = lazy(() => import('./VerifiedPulse'));
const HashtagPulse = lazy(() => import('./HashtagPulse'));
type Tab = 'verified' | 'global' | 'hashtags';
const TABS: { key: Tab; label: string }[] = [{ key: 'verified', label: 'Verified' }, { key: 'global', label: 'Global Pulse' }, { key: 'hashtags', label: 'Hashtags' }];

export default function PulseScreen() {
  const params = useLocalSearchParams<{ tab?: string; city?: string }>(); const router = useRouter(); const { isMobile } = useLayout();
  const tab: Tab = params.tab === 'verified' || params.tab === 'hashtags' ? params.tab : 'global';
  useEffect(() => { document.title = `${TABS.find((t) => t.key === tab)!.label} · INFLIQ`; }, [tab]);
  return (
    <Page width={1240}>
      <Tabs center={!isMobile} tabs={TABS} value={tab} onChange={(t) => router.setParams({ tab: t === 'global' ? undefined : t, city: undefined } as any)} />
      <View style={{ paddingTop: isMobile ? 16 : 24 }}>
        <Suspense fallback={<View aria-busy style={{ gap: 14 }}><Skeleton w="40%" h={34} /><Skeleton w="60%" /><Skeleton h={420} r={24} /></View>}>{tab === 'global' ? <GlobalPulse city={params.city} /> : tab === 'verified' ? <VerifiedPulse /> : <HashtagPulse />}</Suspense>
      </View>
    </Page>
  );
}
