import React, { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { BadgeCheck, Check, Circle, CircleCheck } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import { useAuth } from '@/auth/store';
import { dateTime } from '@/lib/format';
import { useLayout, useTheme } from '@/theme';
import { Avatar, Button, Card, Dialog, Empty, ErrorState, Page, Row, SectionTitle, Skeleton, T, toast, Toggle, VerifiedIcon } from '@/ui';
import { CheckoutForm } from './CheckoutForm';
import { metaOf, ORDERS_KEY, rupees, TIERS, type Tier } from './lib';
import { StatusPill } from './StatusPill';

type Verification = { isVerified: boolean; checklist?: { profileCompleted: boolean; securityEnabled: boolean }; latestRequest: { status: string; category?: string; review_note?: string | null; created_at: string } | null };
const KEY = ['verification'];

export default function VerifiedScreen() {
  const { status, me } = useAuth(); const router = useRouter(); const { isMobile } = useLayout(); const { c } = useTheme();
  const [buying, setBuying] = useState<Tier | null>(null);
  const v = useQuery({ queryKey: KEY, queryFn: () => api.users.verification() as Promise<Verification>, enabled: status === 'authed' });
  const orders = useQuery({ queryKey: ORDERS_KEY, queryFn: async () => (await api.payments.list()).orders, enabled: status === 'authed' });
  if (status === 'guest') return <Page title="Verified" back={isMobile}><Empty icon={BadgeCheck} title="Log in to manage verification" action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} /></Page>;
  // Newest first. Only a payment the server confirmed counts.
  const paid = orders.data?.find((o) => o.purpose === 'badge' && o.status === 'captured' && metaOf(o).tier);
  const paidTier = paid && TIERS.find((t) => t.key === metaOf(paid).tier);
  return (
    <Page title="Verified" back={isMobile} width={620}>
      <View style={{ alignItems: 'center', gap: 8, marginBottom: 26 }}>
        {me ? <><Avatar user={me} size={92} ring="unseen" /><T size={20} weight="bold">{me.name || me.username}</T></> : <><Skeleton w={92} h={92} r={92} /><Skeleton w={140} h={20} /></>}
        {v.isPending ? <Skeleton w={90} /> : v.data ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>{v.data.isVerified ? <VerifiedIcon size={19} /> : null}<T size={14.5} tone={v.data.isVerified ? 'default' : 'secondary'}>{v.data.isVerified ? 'Verified' : 'Not verified'}</T></View> : null}
      </View>
      {v.data?.isVerified ? <BadgeVisibility /> : null}

      <T size={21} weight="bold" role="heading" aria-level={2}>Authentically you</T>
      <T tone="secondary" style={{ marginTop: 4, marginBottom: 16 }}>Choose a Blue, Purple or Gold membership badge. Each payment covers one month and does not renew by itself.</T>
      <View style={{ gap: 12 }}>
        {TIERS.map((t) => {
          const tint = t.tint(c); const mine = paidTier?.key === t.key;
          return (
            <Card key={t.key} pad={18} style={mine ? { borderColor: tint, borderWidth: 1.5 } : undefined}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={{ width: 42, height: 42, borderRadius: 42, backgroundColor: `${tint}22`, alignItems: 'center', justifyContent: 'center' }}><t.icon size={22} color={tint} /></View>
                <View style={{ flex: 1, minWidth: 0 }}><T size={16.5} weight="bold" role="heading" aria-level={3}>{t.name}</T><T size={13.5} tone="secondary">{t.tagline}</T></View>
                <View style={{ alignItems: 'flex-end' }}><T size={18} weight="bold">{rupees(t.amountMinor)}</T><T size={13} tone="secondary">per month</T></View>
              </View>
              <View style={{ gap: 8, marginVertical: 16 }}>{t.benefits.map((b) => <View key={b} style={{ flexDirection: 'row', gap: 10 }}><Check size={17} color={tint} strokeWidth={2.4} style={{ marginTop: 2 }} /><T size={14.5} style={{ flex: 1 }}>{b}</T></View>)}</View>
              {mine ? <T size={13.5} tone="secondary" style={{ marginBottom: 10 }}>Last paid {dateTime(paid!.created_at)}</T> : null}
              <Button full variant={t.key === 'purple' ? 'primary' : 'soft'} title={mine ? `Pay for another month` : `Choose ${t.name.replace(' Badge', '')}`} disabled={!me} onPress={() => setBuying(t)} />
            </Card>
          );
        })}
      </View>

      <SectionTitle>Verification request</SectionTitle>
      {v.isPending ? <Skeleton h={150} r={20} /> : v.isError ? <Card><ErrorState error={v.error} onRetry={() => void v.refetch()} /></Card> : <Request v={v.data} />}

      <Dialog open={!!buying} onClose={() => setBuying(null)} title={buying ? buying.name : ''} width={480}>{buying && me ? <CheckoutForm key={buying.key} tier={buying} /> : null}</Dialog>
    </Page>
  );
}

/** `isVerified` on a profile is already "verified and visible", so on this screen it means the badge is showing. */
function BadgeVisibility() {
  const visible = useAuth((s) => !!s.me?.isVerified);
  const m = useMutation({
    mutationFn: (on: boolean) => api.users.setBadgeVisible(on),
    onSuccess: (_r, on) => {
      const { me } = useAuth.getState(); if (me) useAuth.setState({ me: { ...me, isVerified: on } });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      toast.success(on ? 'Your badge is visible' : 'Your badge is hidden');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return <Card pad={4} style={{ marginBottom: 26 }}><Row last icon={BadgeCheck} title="Show my badge" body="Display the verified badge next to your name." right={<Toggle label="Show my badge" value={m.isPending ? !!m.variables : visible} disabled={m.isPending} onChange={(on) => m.mutate(on)} />} /></Card>;
}

function Request({ v }: { v: Verification }) {
  const { c } = useTheme(); const router = useRouter(); const r = v.latestRequest;
  const pill = r?.status === 'approved' ? { label: 'Approved', tone: 'success' as const } : r?.status === 'rejected' ? { label: 'Not approved', tone: 'danger' as const } : { label: 'In review', tone: 'warning' as const };
  const item = (done: boolean, label: string, href: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {done ? <CircleCheck size={19} color={c.success} /> : <Circle size={19} color={c.muted} />}<T size={14.5} style={{ flex: 1 }}>{label}</T>
      {done ? <T size={13} tone="success">Done</T> : <Button size="sm" variant="ghost" title="Set up" onPress={() => router.push(href as any)} />}
    </View>
  );
  return (
    <Card pad={18}>
      {r ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><T weight="semibold" style={{ flex: 1 }}>Your request</T><StatusPill {...pill} /></View>
          <T size={14} tone="secondary">Sent {dateTime(r.created_at)}</T>
          {r.review_note ? <T size={14.5}>{r.review_note}</T> : null}
        </View>
      ) : null}
      {v.isVerified ? (r ? null : <T tone="secondary">Your account is verified. There is nothing more to do.</T>) : r?.status === 'pending' ? null : (
        <View style={{ gap: 12, marginTop: r ? 18 : 0 }}>
          <T weight="semibold">Applying is not available on the web yet</T>
          <T size={14.5} tone="secondary">A request needs a photo of an identity document. We do not have a private way to upload one here yet, so we do not ask for it. Do not send identity documents in posts, messages or support tickets.</T>
          {v.checklist ? <View style={{ gap: 10, borderTopWidth: 1, borderColor: c.hairline, paddingTop: 14 }}><T size={14} weight="semibold">Get ready</T>{item(v.checklist.profileCompleted, 'Add your name, bio and profile photo', '/edit-profile')}{item(v.checklist.securityEnabled, 'Turn on two-factor authentication', '/settings/security')}</View> : null}
        </View>
      )}
    </Card>
  );
}
