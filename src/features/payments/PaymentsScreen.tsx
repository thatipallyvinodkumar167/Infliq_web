import React from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CreditCard, ReceiptText, RefreshCw } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useAuth } from '@/auth/store';
import { dateTime } from '@/lib/format';
import { useLayout, useTheme } from '@/theme';
import { Card, Empty, ErrorState, IconButton, Page, SectionTitle, Skeleton, T } from '@/ui';
import { CheckoutForm } from './CheckoutForm';
import { ORDERS_KEY, orderStatus, orderTitle, rupees } from './lib';
import { StatusPill } from './StatusPill';

export default function PaymentsScreen() {
  const { status, me } = useAuth(); const router = useRouter(); const { c } = useTheme(); const { isMobile } = useLayout();
  const q = useQuery({ queryKey: ORDERS_KEY, queryFn: async () => (await api.payments.list()).orders, enabled: status === 'authed', refetchOnMount: 'always' });
  if (status === 'guest') return <Page title="Payments" back={isMobile}><Empty icon={CreditCard} title="Log in to see your payments" action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} /></Page>;
  return (
    <Page title="Payments" subtitle="Pay for badges, boosts and tips, and see past payments." back={isMobile} width={620}>
      <Card pad={isMobile ? 16 : 22}><T size={17} weight="bold" role="heading" aria-level={2} style={{ marginBottom: 16 }}>New payment</T>{me ? <CheckoutForm key={me.id} /> : <View style={{ gap: 14 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={48} r={14} />)}</View>}</Card>
      <SectionTitle right={<IconButton size={36} label="Refresh payment history" disabled={q.isFetching} onPress={() => void q.refetch()} icon={<RefreshCw size={17} color={c.text2} />} />}>Payment history</SectionTitle>
      {q.isPending ? <View style={{ gap: 10 }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={68} r={16} />)}</View>
        : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        : !q.data?.length ? <Empty icon={ReceiptText} title="No payments yet" body="Payments you make appear here with their status." />
        : (<>
          <Card pad={0}>{q.data.map((o, i) => (
            <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderBottomWidth: i === q.data.length - 1 ? 0 : 1, borderColor: c.hairline }}>
              <View style={{ flex: 1, minWidth: 0 }}><T weight="semibold" numberOfLines={1}>{orderTitle(o)}</T><T size={13} tone="secondary">{dateTime(o.created_at)}</T>{o.provider_order_id ? <T size={12} tone="secondary" selectable numberOfLines={1}>{o.provider_order_id}</T> : null}</View>
              <View style={{ alignItems: 'flex-end', gap: 5 }}><T weight="bold">{rupees(o.amount_minor)}</T><StatusPill {...orderStatus(o.status)} /></View>
            </View>
          ))}</Card>
          {q.data.some((o) => o.status === 'created') ? <T size={13} tone="secondary" style={{ marginTop: 10 }}>"Not confirmed" means the bank has not confirmed the payment, or it was never finished. If money left your account, contact support with the order number before you pay again.</T> : null}
        </>)}
    </Page>
  );
}
