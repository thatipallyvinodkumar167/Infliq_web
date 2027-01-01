import React from 'react';
import { Linking, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { Globe, Mail } from 'lucide-react-native';
import { gradients } from '@/theme';
import { ErrorState, LogoMark, Row, SectionTitle, T, Wordmark } from '@/ui';
import { aboutQuery } from './HelpScreen';
import { Group, LinkRow, RowsSkeleton, SettingsPage } from './parts';

export default function AboutScreen() {
  const q = useQuery(aboutQuery); const a = q.data?.about; const policies = q.data?.policies ?? [];
  return (
    <SettingsPage title="About INFLIQ">
      {!a ? (q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <RowsSkeleton rows={6} />) : (<>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 28, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><LogoMark size={36} color="#fff" /><Wordmark height={21} color="#fff" /></View>
          <T size={24} weight="bold" color="#fff">{a.headline}</T><T color="rgba(255,255,255,0.88)" style={{ maxWidth: 460 }}>{a.description}</T><T size={13} color="rgba(255,255,255,0.78)">Version {a.webVersion}</T>
        </LinearGradient>
        <SectionTitle>Contact</SectionTitle>
        <Group>
          <Row icon={Mail} title="Support email" body={a.supportEmail} onPress={() => void Linking.openURL(`mailto:${a.supportEmail}`)} />
          <Row icon={Globe} title="Website" body={a.websiteUrl.replace(/^https?:\/\//, '')} onPress={() => { if (/^https?:\/\//.test(a.websiteUrl)) window.open(a.websiteUrl, '_blank', 'noopener'); }} last />
        </Group>
        <SectionTitle>Policies</SectionTitle>
        <Group>{policies.map((p, i) => <LinkRow key={p.id} href={`/settings/policy/${p.slug}`} title={p.title} body={p.subtitle} last={i === policies.length - 1} />)}</Group>
      </>)}
    </SettingsPage>
  );
}
