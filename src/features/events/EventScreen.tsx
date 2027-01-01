import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CalendarDays, CalendarPlus, CalendarX, Globe, MapPin, Share2, Ticket, Users } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { ApiError, errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import { useAuth, useGate } from '@/auth/store';
import { plural } from '@/lib/format';
import { useLayout, useTheme } from '@/theme';
import { Button, Card, Confirm, Empty, ErrorState, IconButton, Page, Row, Skeleton, T, toast, UserRow } from '@/ui';
import { FollowButton } from '@/ui/FollowButton';
import { shareLink } from '../explore/share';
import { EventCover, eventIcs, hostOf, isOver, nice, priceText, spotsLeft, type FullEvent } from './lib';

type Data = { event: FullEvent; attendeesCount?: number };
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const router = useRouter(); const { c } = useTheme(); const { isMobile, isDesktop } = useLayout(); const gate = useGate(); const status = useAuth((s) => s.status); const [ask, setAsk] = useState(false);
  const key = ['events', 'detail', id];
  const f = useQuery({ queryKey: key, queryFn: () => api.events.get(id) as Promise<Data>, enabled: status !== 'loading' });
  const e = f.data?.event;
  useEffect(() => { document.title = `${e?.title ?? 'Event'} · INFLIQ`; }, [e?.title]);
  const book = useMutation({
    mutationFn: (on: boolean) => (on ? api.events.book(id) : api.events.cancel(id)),
    onSuccess: (_, on) => {
      setAsk(false); toast.success(on ? 'You are going' : 'Booking cancelled');
      queryClient.setQueryData<Data>(key, (d) => d && ({ ...d, event: { ...d.event, isBooked: on, attendeesCount: Math.max(0, (d.event.attendeesCount ?? 0) + (on ? 1 : -1)) } }));
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (x) => { setAsk(false); toast.error(errorMessage(x)); void f.refetch(); },
  });
  if (f.isPending) return <Page width={980} back title="Event"><View aria-busy style={{ gap: 16 }}><Skeleton h={320} r={24} /><Skeleton w="60%" h={28} /><Skeleton w="40%" /><Skeleton h={90} r={16} /></View></Page>;
  if (!e) return <Page back title="Event">{f.error instanceof ApiError && f.error.status === 404 ? <Empty icon={CalendarX} title="This event is not available" body="It may have been removed, or the link is wrong." action={{ label: 'See all events', onPress: () => router.replace('/events' as any) }} /> : <ErrorState error={f.error} onRetry={() => void f.refetch()} />}</Page>;
  const host = hostOf(e); const over = isOver(e); const left = spotsLeft(e); const full = left === 0 && !e.isBooked; const paid = Number(e.price_minor || 0) > 0; const place = [e.venue, e.city].filter(Boolean).join(', ');
  const panel = (
    <Card style={{ gap: 14, ...(isDesktop ? ({ position: 'sticky', top: 24 } as any) : {}) }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><T size={26} weight="bold">{priceText(e)}</T>{paid ? <T tone="secondary" size={14}>per person</T> : null}</View>
      <T size={14} tone={left !== null && left <= 10 && !over ? 'danger' : 'secondary'}>{over ? 'This event has ended.' : left === null ? 'Open to everyone' : left === 0 ? 'No spots left' : `${plural(left, 'spot')} left of ${e.capacity}`}</T>
      {e.isBooked && !over ? <Button title="Cancel booking" variant="secondary" full size="lg" onPress={() => setAsk(true)} /> : <Button title={over ? 'Event ended' : full ? 'Sold out' : 'Book my spot'} icon={Ticket} full size="lg" disabled={over || full} loading={book.isPending} onPress={() => gate('book this event', () => book.mutate(true))} />}
      {paid && !over ? <T size={13} tone="secondary">Booking reserves your spot. INFLIQ does not collect the ticket price, so pay the organiser directly.</T> : null}
      {!over ? <Button title="Add to calendar" icon={CalendarPlus} variant="soft" full onPress={() => eventIcs(e)} /> : null}
    </Card>
  );
  return (
    <Page width={980} back title="Event" right={<IconButton label="Share event" bg={c.elevated} onPress={() => void shareLink(`/events/${e.id}`, e.title)} icon={<Share2 size={18} color={c.text} />} />}>
      <View style={{ borderRadius: 24, overflow: 'hidden', marginBottom: 24 }}><EventCover e={e} height={isMobile ? 210 : 360} /></View>
      <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: 28 }}>
        <View style={{ flex: isDesktop ? 1 : undefined, minWidth: 0, gap: 18 }}>
          <View style={{ gap: 6 }}>{e.category ? <T size={13} weight="bold" tone="primary">{nice(e.category)}</T> : null}<T size={isMobile ? 26 : 36} weight="bold" role="heading" aria-level={2}>{e.title}</T></View>
          <Card pad={0}>
            <Row icon={CalendarDays} title={when(e.starts_at)} body={e.ends_at ? `Ends ${when(e.ends_at)}` : 'Shown in your time zone'} />
            <Row icon={MapPin} title={place || 'Location to be announced'} body={place ? 'Open in maps' : undefined} onPress={place ? () => { window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`, '_blank', 'noopener,noreferrer'); } : undefined} />
            <Row icon={Users} title={`${plural(e.attendeesCount ?? 0, 'person', 'people')} going`} body={e.isBooked ? 'Including you' : undefined} last={!e.city} />
            {e.city ? <Row icon={Globe} title="See it on Global Pulse" onPress={() => router.push(`/pulse?city=${encodeURIComponent(e.city!)}` as any)} last /> : null}
          </Card>
          {isDesktop ? null : panel}
          {e.description ? <View style={{ gap: 8 }}><T size={18} weight="bold" role="heading" aria-level={3}>About this event</T><T lh={25} tone="secondary">{e.description}</T></View> : null}
          {host ? <View style={{ gap: 6 }}><T size={18} weight="bold" role="heading" aria-level={3}>Organiser</T><UserRow user={host} right={<FollowButton userId={host.id} username={host.username} />} /></View> : null}
        </View>
        {isDesktop ? <View style={{ width: 320 }}>{panel}</View> : null}
      </View>
      <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={() => book.mutate(false)} loading={book.isPending} danger title="Cancel your booking?" body={e.capacity ? 'Your spot will be given back, and someone else may take it.' : 'You can book again at any time before the event.'} action="Cancel booking" />
    </Page>
  );
}
