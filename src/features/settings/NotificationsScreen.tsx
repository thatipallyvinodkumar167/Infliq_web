import React from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { BellOff } from 'lucide-react-native';
import type { Preferences } from '@/api/types';
import { useTheme } from '@/theme';
import { ErrorState, SectionTitle, T, Toggle } from '@/ui';
import { Group, prefsQuery, RowsSkeleton, SettingsPage, ToggleRow, useSetPrefs } from './parts';

type N = Preferences['notifications'];
const PUSH: [keyof N, string, string][] = [
  ['pushLikesComments', 'Likes and comments', 'Activity on your posts'],
  ['pushMessagesCalls', 'Messages and calls', 'Direct messages and call alerts'],
  ['pushFollowersRequests', 'Followers and requests', 'New followers and follow requests'],
  ['pushLiveVideo', 'Live video', 'When creators you follow go live'],
  ['pushRecommendations', 'Recommendations', 'Posts and communities you may like'],
];
export default function NotificationsScreen() {
  const { c } = useTheme(); const q = useQuery(prefsQuery); const set = useSetPrefs();
  const n = q.data?.preferences.notifications;
  const change = (k: keyof N) => (v: boolean) => set.mutate({ notifications: { [k]: v } });
  return (
    <SettingsPage title="Notifications" subtitle="Choose what reaches you, and when.">
      {!n ? (q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <RowsSkeleton rows={7} />) : (<>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, borderRadius: 20, backgroundColor: n.pauseAll ? c.primarySoft : c.elevated }}>
          <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: n.pauseAll ? c.primary : c.bg, alignItems: 'center', justifyContent: 'center' }}><BellOff size={21} color={n.pauseAll ? '#fff' : c.text2} /></View>
          <View style={{ flex: 1 }}><T size={16} weight="bold">Do Not Disturb</T><T size={14} tone="secondary">{n.pauseAll ? 'On. Alerts are silent, and everything still waits in Notifications.' : 'Silence every alert. Nothing is lost: it all stays in Notifications.'}</T></View>
          <Toggle label="Do Not Disturb" value={n.pauseAll} onChange={change('pauseAll')} />
        </View>
        <SectionTitle>Activity and conversations</SectionTitle>
        <Group>{PUSH.map(([k, title, body], i) => <ToggleRow key={k} title={title} body={body} value={n[k]} onChange={change(k)} disabled={n.pauseAll} last={i === PUSH.length - 1} />)}</Group>
        {n.pauseAll ? <T size={13} tone="secondary" style={{ marginTop: 10 }}>Turn off Do Not Disturb to change these.</T> : null}
        <SectionTitle>Email</SectionTitle>
        <Group><ToggleRow title="Email notifications" body="Important updates by email" value={n.emailNotifications} onChange={change('emailNotifications')} last /></Group>
      </>)}
    </SettingsPage>
  );
}
