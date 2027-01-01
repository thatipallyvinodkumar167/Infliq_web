import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import type { Audience, Privacy } from '@/api/types';
import { useAuth } from '@/auth/store';
import { Confirm, ErrorState, SectionTitle } from '@/ui';
import { ChoiceRow, Group, LinkRow, RowsSkeleton, SettingsPage, ToggleRow, useOptimistic, type Option } from './parts';

const KEY = ['privacy'];
const AUDIENCE: Option<Audience>[] = [{ key: 'everyone', label: 'Everyone' }, { key: 'followers', label: 'Followers', body: 'Only people who follow you' }, { key: 'none', label: 'No one' }];
export default function PrivacyScreen() {
  const q = useQuery({ queryKey: KEY, queryFn: () => api.social.privacy() });
  const set = useOptimistic<{ privacy: Privacy }, Partial<Privacy>>(KEY, (p) => api.social.setPrivacy(p), (d, p) => ({ privacy: { ...d.privacy, ...p } }));
  const [goPublic, setGoPublic] = useState(false);
  const p = q.data?.privacy;
  const setPrivate = (privateAccount: boolean) => set.mutate({ privateAccount }, { onSuccess: () => { const me = useAuth.getState().me; if (me) useAuth.setState({ me: { ...me, isPrivate: privateAccount } }); } });
  return (
    <SettingsPage title="Privacy" subtitle="Decide who can see you and who can reach you.">
      {!p ? (q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <RowsSkeleton rows={6} />) : (<>
        <Group>
          <ToggleRow title="Private account" body="Only followers you approve can see your posts and stories. People who follow you now stay." value={p.privateAccount} onChange={(v) => (v ? setPrivate(true) : setGoPublic(true))} />
          <ToggleRow title="Activity status" body="Let people see when you are online" value={p.showActivityStatus} onChange={(v) => set.mutate({ showActivityStatus: v })} last />
        </Group>
        <SectionTitle>Interactions</SectionTitle>
        <Group>
          <ChoiceRow title="Who can message you" value={p.whoCanMessage} options={AUDIENCE} onChange={(v) => set.mutate({ whoCanMessage: v })} />
          <ChoiceRow title="Who can comment on your posts" value={p.whoCanComment} options={AUDIENCE} onChange={(v) => set.mutate({ whoCanComment: v })} />
          <ChoiceRow title="Who can tag you" value={p.whoCanTag} options={AUDIENCE} onChange={(v) => set.mutate({ whoCanTag: v })} last />
        </Group>
        <SectionTitle>Finding people</SectionTitle>
        <Group><ToggleRow title="Contact sync" body="Use contacts from the mobile app to suggest people you know" value={p.connectContacts} onChange={(v) => set.mutate({ connectContacts: v })} last /></Group>
        <SectionTitle>Accounts</SectionTitle>
        <Group>
          <LinkRow href="/settings/connections?list=blocked" title="Blocked accounts" />
          <LinkRow href="/settings/connections?list=muted" title="Muted accounts" />
          <LinkRow href="/settings/connections?list=restricted" title="Restricted accounts" />
          <LinkRow href="/settings/connections?list=close" title="Close friends" last />
        </Group>
        <Confirm open={goPublic} onClose={() => setGoPublic(false)} onConfirm={() => { setGoPublic(false); setPrivate(false); }} title="Make your account public?" body="Anyone will be able to see your posts and stories, and follow you without asking." action="Make public" />
      </>)}
    </SettingsPage>
  );
}
