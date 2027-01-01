import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Clapperboard, Radio, Video } from 'lucide-react-native';
import { useGate } from '@/auth/store';
import { gradients, useLayout } from '@/theme';
import { Card, Page, Row, SectionTitle, T } from '@/ui';

export default function LiveScreen() {
  const { isMobile } = useLayout(); const router = useRouter(); const gate = useGate();
  const go = (href: string) => gate('create', () => router.push(href as any));
  return (
    <Page title="Live">
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={{ borderRadius: 28, minHeight: isMobile ? 340 : 400, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28 }}>
        <View style={{ width: 88, height: 88, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}><Radio size={42} color="#fff" strokeWidth={1.7} /></View>
        <T size={13} weight="semibold" color="#fff">Coming soon</T>
        <T size={isMobile ? 26 : 32} weight="bold" color="#fff" align="center" role="heading" aria-level={2}>Live video is on the way</T>
        <T color="rgba(255,255,255,0.88)" align="center" style={{ maxWidth: 420 }}>You will be able to stream to your followers and watch creators in real time. There are no live streams on INFLIQ yet.</T>
      </LinearGradient>
      <SectionTitle>Share a video today</SectionTitle>
      <Card pad={0} style={{ overflow: 'hidden' }}>
        <Row icon={Clapperboard} title="Create a short" body="Vertical video, up to 3 minutes" onPress={() => go('/create/short')} />
        <Row icon={Video} title="Upload to Vision" body="Long video, up to 4 hours" onPress={() => go('/create/vision')} last />
      </Card>
    </Page>
  );
}
