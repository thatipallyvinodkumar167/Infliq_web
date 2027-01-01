import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarPlus, CalendarSearch, Globe, MapPin, Plus } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import { useGate } from '@/auth/store';
import { useLayout, useTheme } from '@/theme';
import { Button, Chip, Empty, ErrorState, LoadMore, Page, T, Tap } from '@/ui';
import { SearchBox, useDebounced } from '../explore/SearchBox';
import { EventCard, EventCardSkeleton, nice } from './lib';

const EventForm = lazy(() => import('./EventForm'));
type When = 'any' | 'today' | 'week' | 'month';
const WHEN: { k: When; l: string }[] = [{ k: 'any', l: 'Any date' }, { k: 'today', l: 'Today' }, { k: 'week', l: 'Next 7 days' }, { k: 'month', l: 'Next 30 days' }];

export default function EventsScreen() {
  const params = useLocalSearchParams<{ city?: string }>(); const router = useRouter(); const gate = useGate(); const { c } = useTheme(); const { isMobile } = useLayout();
  const [text, setText] = useState(''); const [cityText, setCity] = useState(params.city ?? ''); const [category, setCategory] = useState(''); const [when, setWhen] = useState<When>('any'); const [open, setOpen] = useState(false);
  const q = useDebounced(text.trim()), city = useDebounced(cityText.trim()); const [known, setKnown] = useState<string[]>([]);
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const f = useOffsetList(['events', 'list', q, city, category], (p) => api.events.list({ q, city, category, fromDate: today.toISOString(), ...p }).then((r) => ({ items: r.events, hasMore: (r as { hasMore?: boolean }).hasMore })), { limit: 24 });
  const until = when === 'any' ? Infinity : today.getTime() + { today: 1, week: 7, month: 30 }[when] * 86400_000;
  const items = f.items.filter((e) => new Date(e.starts_at).getTime() < until);
  const cats = useMemo(() => [...new Set([...known, ...f.items.map((e) => e.category).filter((x): x is string => !!x)])], [known, f.items]);
  useEffect(() => { if (cats.length !== known.length) setKnown(cats); }, [cats, known]);
  const create = () => gate('create an event', () => setOpen(true)); const filtered = !!(q || city || category || when !== 'any');
  const clear = () => { setText(''); setCity(''); setCategory(''); setWhen('any'); };
  return (
    <Page title="Events" subtitle={isMobile ? undefined : 'Meet people in the real world'} width={1080} right={<Button title={isMobile ? 'Create' : 'Create event'} icon={Plus} size={isMobile ? 'sm' : 'md'} onPress={create} />}>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <SearchBox label="Search events" placeholder="Search events" value={text} onChange={setText} style={{ flexGrow: 2, flexBasis: 260 }} />
          <SearchBox label="Filter by city" placeholder="City" value={cityText} onChange={setCity} style={{ flexGrow: 1, flexBasis: 160 }} />
          <Tap href="/pulse" style={{ height: 46, borderRadius: 23, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.primarySoft }}><Globe size={18} color={c.primaryText} /><T size={14} weight="semibold" tone="primary">Open globe</T></Tap>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {WHEN.map((w) => <Chip key={w.k} label={w.l} active={when === w.k} onPress={() => setWhen(w.k)} />)}
          {cats.length ? <View style={{ width: 1, backgroundColor: c.hairline, marginHorizontal: 4 }} /> : null}
          {cats.map((x) => <Chip key={x} label={nice(x)} active={category === x} onPress={() => setCategory(category === x ? '' : x)} />)}
        </ScrollView>
        {f.isPending ? <Grid>{[0, 1, 2, 3, 4, 5].map((i) => <EventCardSkeleton key={i} />)}</Grid> : f.isError && !f.items.length ? <ErrorState error={f.error} onRetry={() => void f.refetch()} />
          : items.length ? <Grid>{items.map((e) => <EventCard key={e.id} e={e} />)}</Grid>
          : filtered ? <Empty icon={city ? MapPin : CalendarSearch} title={city ? `No upcoming events in ${city}` : 'No events match'} body="Try other dates, another city or fewer filters." action={{ label: 'Clear filters', onPress: clear }} />
          : <Empty icon={CalendarPlus} title="No upcoming events" body="Host a meetup, a show or a workshop. It will appear here and on the Global Pulse globe." action={{ label: 'Create event', onPress: create }} />}
        <LoadMore enabled={f.hasNextPage && (when === 'any' || items.length === f.items.length)} loading={f.isFetchingNextPage} onReach={() => void f.fetchNextPage()} />
      </View>
      {open ? <Suspense fallback={null}><EventForm city={cityText} onClose={() => setOpen(false)} onDone={(e) => router.push(`/events/${e.id}` as any)} /></Suspense> : null}
    </Page>
  );
}
const Grid = ({ children }: { children: React.ReactNode }) => <View style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16 } as any}>{children}</View>;
