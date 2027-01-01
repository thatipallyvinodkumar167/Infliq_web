import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CircleCheck, CircleX, Clock3, ReceiptText, Undo2 } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useAuth } from '@/auth/store';
import { dateTime } from '@/lib/format';
import { storage } from '@/lib/storage';
import { useTheme } from '@/theme';
import { Button, Card, Empty, ErrorState, Page, Skeleton, Spinner, T } from '@/ui';
import { LAST_ORDER, ORDERS_KEY, orderTitle, rupees } from './lib';

const POLL_MS = 3000; const GIVE_UP_MS = 60_000;
/** Reads the order from the API. Nothing in the return URL is used, because anyone can type one. */
export default function PaymentResultScreen() {
  const { status } = useAuth(); const router = useRouter(); const { c } = useTheme();
  const [waiting, setWaiting] = useState(true); const orderId = useRef(storage.get(LAST_ORDER)).current;
  const q = useQuery({
    queryKey: ORDERS_KEY, queryFn: async () => (await api.payments.list()).orders, enabled: status === 'authed' && !!orderId, refetchOnMount: 'always',
    refetchInterval: (s) => (waiting && isOpen(s.state.data?.find((o) => o.id === orderId)?.status) ? POLL_MS : false),
  });
  const order = q.data?.find((o) => o.id === orderId);
  const settled = !!order && !isOpen(order.status);
  useEffect(() => { const t = setTimeout(() => setWaiting(false), GIVE_UP_MS); return () => clearTimeout(t); }, []);
  useEffect(() => { if (settled && order.purpose === 'badge') void useAuth.getState().refreshMe(); }, [settled, order?.purpose]);
  const history = () => router.replace('/settings/payments' as any);

  let body: React.ReactNode;
  if (status === 'guest') body = <Empty icon={ReceiptText} title="Log in to see this payment" action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} />;
  else if (!orderId) body = <Empty icon={ReceiptText} title="No recent payment here" body="Your payment history shows the status of every payment." action={{ label: 'Open payment history', onPress: history }} />;
  else if (status === 'loading' || q.isPending) body = <Card pad={28}><View style={{ alignItems: 'center', gap: 14 }}><Skeleton w={72} h={72} r={72} /><Skeleton w={200} h={22} /><Skeleton w={260} /></View></Card>;
  else if (q.isError && !order) body = <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  else if (!order) body = <Empty icon={ReceiptText} title="This payment was not found" body="It may belong to another account. Check your payment history." action={{ label: 'Open payment history', onPress: history }} />;
  else {
    const v = order.status === 'captured' ? { I: CircleCheck, col: c.success, title: 'Payment received', text: order.purpose === 'badge' ? 'Thank you. Your membership status is on the Verified page.' : 'Thank you. This payment is confirmed.' }
      : order.status === 'failed' ? { I: CircleX, col: c.danger, title: 'Payment did not go through', text: 'If money left your account, contact support with the order number below before you try again.' }
      : order.status === 'refunded' ? { I: Undo2, col: c.text2, title: 'Payment refunded', text: 'This payment was returned to you.' }
      : { I: Clock3, col: c.warning, title: waiting ? 'Checking your payment' : 'Not confirmed yet', text: waiting ? 'This usually takes a few seconds. Keep this page open.' : 'We have not received a confirmation. If you finished paying, do not pay again: check your payment history later or contact support.' };
    body = (
      <Card pad={28}>
        <View role="status" aria-live="polite" style={{ alignItems: 'center', gap: 10 }}>
          <View style={{ width: 76, height: 76, borderRadius: 76, backgroundColor: `${v.col}1A`, alignItems: 'center', justifyContent: 'center' }}><v.I size={38} color={v.col} /></View>
          <T size={22} weight="bold" align="center" role="heading" aria-level={2}>{v.title}</T><T tone="secondary" align="center" style={{ maxWidth: 380 }}>{v.text}</T>
          {isOpen(order.status) && waiting ? <Spinner /> : null}
        </View>
        <View style={{ borderTopWidth: 1, borderColor: c.hairline, marginTop: 20, paddingTop: 16, gap: 10 }}>
          {([['For', orderTitle(order)], ['Amount', rupees(order.amount_minor)], ['Started', dateTime(order.created_at)], ['Order number', order.provider_order_id ?? order.id]] as const).map(([k, val]) => <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}><T size={14} tone="secondary">{k}</T><T size={14} weight="medium" align="right" selectable style={{ flexShrink: 1, overflowWrap: 'anywhere' } as any}>{val}</T></View>)}
        </View>
        <View style={{ gap: 10, marginTop: 22 }}>
          {isOpen(order.status) && !waiting ? <Button full title="Check again" loading={q.isFetching} onPress={() => void q.refetch()} /> : null}
          {order.status === 'captured' && order.purpose === 'badge' ? <Button full title="View membership" onPress={() => router.replace('/settings/verified' as any)} /> : null}
          <Button full variant="secondary" title="Payment history" onPress={history} />
        </View>
      </Card>
    );
  }
  return <Page title="Payment status" width={520}>{body}</Page>;
}
const isOpen = (s?: string) => s === 'created' || s === 'authorized';
