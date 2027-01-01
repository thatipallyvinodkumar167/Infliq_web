import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, ChevronRight, Globe as GlobeIcon, MapPin, Plus } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { useGate } from '@/auth/store';
import { gradients, radius, useLayout, useTheme } from '@/theme';
import { Button, ErrorState, mediaThumb, postHref, Skeleton, T, Tap } from '@/ui';
import { SearchBox } from '../explore/SearchBox';
import { countryCenter, eventRow, findCity, norm, postRow, searchGeo, toPlaces, type Place } from './geo';
import type { GlobeFocus } from './Globe';
import { countText, ItemRow, PlaceCard, Thumb } from './PlaceCard';

const Globe = lazy(() => import('./Globe'));
const EventForm = lazy(() => import('../events/EventForm'));
type Scope = { country: string | null; city: string | null };
type Suggestion = { id: string; title: string; note: string; run: () => void };
const WORLD: Scope = { country: null, city: null };

export default function GlobalPulse({ city }: { city?: string }) {
  const { c } = useTheme(); const { isMobile, isDesktop, height: vh } = useLayout(); const router = useRouter(); const gate = useGate();
  const from = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); }, []);
  const events = useQuery({ queryKey: ['events', 'globe'], queryFn: () => api.events.list({ fromDate: from, ...{ limit: 100 } }) });
  const pulse = useQuery({ queryKey: ['feed', 'global-pulse', 'globe'], queryFn: () => api.feed.globalPulse({ limit: 40 }) });
  const wide = useQuery({ queryKey: ['feed', 'explore', 'globe'], queryFn: () => api.feed.explore('all', { limit: 40 }) });
  const places = useMemo(() => {
    const seen = new Set<string>(); const posts = [...(pulse.data?.posts ?? []), ...(wide.data?.posts ?? [])].filter((p) => !seen.has(p.id) && !!seen.add(p.id));
    return toPlaces([...(events.data?.events ?? []).map(eventRow), ...posts.map((p) => postRow(p, mediaThumb(p), postHref(p)))]);
  }, [events.data, pulse.data, wide.data]);
  const loading = events.isPending || pulse.isPending || wide.isPending; const failed = events.isError && pulse.isError && wide.isError;

  const [scope, setScope] = useState<Scope>(WORLD); const [selected, setSelected] = useState<string | null>(null); const [focus, setFocus] = useState<GlobeFocus | null>(null); const [create, setCreate] = useState(false); const flights = useRef(0); const [pin, setPin] = useState<{ name: string; lat: number; lng: number } | null>(null);
  const [text, setText] = useState(''); const [open, setOpen] = useState(false); const [active, setActive] = useState(0);
  const fly = (lat: number, lng: number, zoom: number) => setFocus({ lat, lng, zoom, key: String(++flights.current) });
  const goPlace = (p: Place) => { setScope({ country: p.country, city: p.name }); setSelected(p.key); setPin(null); fly(p.lat, p.lng, 2.6); };
  const goCountry = (country: string) => { const mine = places.filter((p) => p.country === country); const at = mine.length ? { lat: mine.reduce((s, p) => s + p.lat, 0) / mine.length, lng: mine.reduce((s, p) => s + p.lng, 0) / mine.length } : countryCenter(country); setScope({ country, city: null }); setSelected(null); setPin(null); fly(at.lat, at.lng, 1.9); };
  const goCity = (name: string, country: string, lat: number, lng: number) => { const p = places.find((x) => x.name === name && x.country === country); if (p) goPlace(p); else { setScope({ country, city: name }); setSelected(null); setPin({ name, lat, lng }); fly(lat, lng, 2.6); } };
  const goWorld = () => { setScope(WORLD); setSelected(null); setPin(null); fly(18, 62, 1); };
  const select = (key: string | null) => { const p = places.find((x) => x.key === key); if (p) goPlace(p); else { setSelected(null); setPin(null); setScope((s) => (s.city ? { country: s.country, city: null } : s)); } };

  // /pulse?city=… opens on that city once its content is known.
  const opened = useRef<string | null>(null);
  useEffect(() => { if (!city || loading || opened.current === city) return; opened.current = city; const k = findCity(city); const p = places.find((x) => norm(x.name) === norm(k?.name ?? city)); if (p) goPlace(p); else if (k) goCity(k.name, k.country, k.lat, k.lng); }, [city, loading, places]); // eslint-disable-line react-hooks/exhaustive-deps

  const suggestions = useMemo<Suggestion[]>(() => {
    const s = norm(text); if (s.length < 2) return [];
    const geo = searchGeo(text, 5).map((h) => ({ id: `${h.kind}-${h.name}-${h.country}`, title: h.name, note: h.kind === 'country' ? 'Country' : h.country, run: () => (h.kind === 'country' ? goCountry(h.country) : goCity(h.name, h.country, h.lat, h.lng)) }));
    const items = places.flatMap((p) => p.items.filter((i) => i.kind === 'event' && norm(i.title).includes(s)).map((i) => ({ id: i.id, title: i.title, note: p.name, run: () => goPlace(p) }))).slice(0, 4);
    const other = places.filter((p) => !findCity(p.name) && norm(p.name).includes(s)).slice(0, 2).map((p) => ({ id: p.key, title: p.name, note: countText(p), run: () => goPlace(p) }));
    return [...items, ...geo, ...other];
  }, [text, places]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (s: Suggestion) => { s.run(); setText(''); setOpen(false); };
  const onKey = (k: string, e: { preventDefault: () => void }) => {
    if (k === 'Escape') return setOpen(false);
    if (!suggestions.length) return;
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); setOpen(true); setActive((i) => (i + (k === 'ArrowDown' ? 1 : suggestions.length - 1)) % suggestions.length); }
    if (k === 'Enter' && suggestions[active]) choose(suggestions[active]);
  };

  const inScope = places.filter((p) => (!scope.country || p.country === scope.country) && (!scope.city || p.name === scope.city)); const rows = inScope.flatMap((p) => p.items.map((i) => ({ i, p }))).sort((a, b) => Number(b.i.kind === 'event') - Number(a.i.kind === 'event')); const nEvents = inScope.reduce((s, p) => s + p.events, 0);
  const globeH = isDesktop ? Math.max(460, Math.min(740, vh - (places.length ? 200 : 130))) : isMobile ? 390 : 520; const where = scope.city ?? scope.country; const newEvent = () => gate('create an event', () => setCreate(true));

  const crumb = (label: string, on: boolean, run: () => void, first?: boolean) => (
    <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {first ? null : <ChevronRight size={15} color={c.muted} />}
      <Tap onPress={run} aria-current={on ? 'location' : undefined} hover={on ? c.primaryPressed : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, borderRadius: 16, paddingHorizontal: 13, backgroundColor: on ? c.primary : c.elevated }}>{first ? <GlobeIcon size={14} color={on ? c.onPrimary : c.text} /> : null}<T size={13} weight="semibold" color={on ? c.onPrimary : c.text}>{label}</T></Tap>
    </View>
  );
  const head = (
    <View style={{ gap: 14, zIndex: 6 }}>
      <View><T size={isMobile ? 25 : 36} weight="bold" tone="secondary">Discover events</T><T size={isMobile ? 25 : 36} weight="bold" role="heading" aria-level={1} aria-label="Discover events around the world">around the <T size={isMobile ? 25 : 36} weight="bold" tone="primary">world</T></T></View>
      <View style={{ zIndex: 5 }}>
        <SearchBox label="Search a country, city or event" placeholder="Search India, Hyderabad, New York" value={text} onChange={(v) => { setText(v); setOpen(true); setActive(0); }} onKey={onKey} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 160)} combobox={{ open: open && suggestions.length > 0, listId: 'pulse-places', activeId: suggestions[active] ? `pulse-place-${active}` : undefined }} />
        {open && norm(text).length > 1 ? (
          <View id="pulse-places" role={'listbox' as any} style={{ position: 'absolute', top: 52, left: 0, right: 0, zIndex: 20, borderRadius: 18, backgroundColor: c.card, borderWidth: 1, borderColor: c.hairline, padding: 6, boxShadow: `0 18px 44px ${c.shadow}` } as any}>
            {suggestions.length ? suggestions.map((s, i) => <Tap key={s.id} nativeID={`pulse-place-${i}`} role="option" aria-selected={i === active} tabIndex={-1} onPress={() => choose(s)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: i === active ? c.hover : undefined }}><MapPin size={16} color={c.primaryText} /><T weight="medium" numberOfLines={1} style={{ flexShrink: 1 }}>{s.title}</T><T size={13} tone="secondary" numberOfLines={1}>{s.note}</T></Tap>)
              : <T size={14} tone="secondary" style={{ padding: 12 }}>No place or event matches "{text.trim()}".</T>}
          </View>
        ) : null}
      </View>
      <View role="navigation" aria-label="Location" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, rowGap: 8 }}>{crumb('World', !where, goWorld, true)}{scope.country ? crumb(scope.country, !scope.city, () => goCountry(scope.country!)) : null}{scope.city && scope.city !== scope.country ? crumb(scope.city, true, () => { const p = places.find((x) => x.key === selected); if (p) goPlace(p); }) : null}</View>
    </View>
  );
  const globe = (
    <Suspense fallback={<View style={{ height: globeH, alignItems: 'center', justifyContent: 'center' }}><Skeleton w={globeH * 0.8} h={globeH * 0.8} r={globeH} /></View>}>
      <Globe places={places} focus={focus} selected={selected} height={globeH} pin={pin} onSelect={select} onReset={goWorld} renderCard={(p) => <PlaceCard place={p} />} />
    </Suspense>
  );
  const rail = places.length ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
      {places.map((p) => { const on = p.key === selected; return <Tap key={p.key} aria-pressed={on} onPress={() => goPlace(p)} hover={on ? c.primaryPressed : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, paddingRight: 16, borderRadius: 18, borderWidth: 1, borderColor: on ? c.primary : c.hairline, backgroundColor: on ? c.primary : c.card }}><Thumb item={p.items.find((i) => i.image) ?? p.items[0]} size={40} /><View><T size={14} weight="semibold" color={on ? c.onPrimary : c.text}>{p.name}</T><T size={12} weight="medium" color={on ? c.onPrimary : c.primaryText}>{countText(p)}</T></View></Tap>; })}
    </ScrollView>
  ) : null;
  const list = loading ? <View aria-busy style={{ gap: 16 }}>{[0, 1, 2, 3].map((i) => <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Skeleton w={58} h={58} r={15} /><View style={{ flex: 1, gap: 8 }}><Skeleton w="70%" /><Skeleton w="40%" h={11} /></View></View>)}</View>
    : failed ? <ErrorState error={events.error} onRetry={() => { void events.refetch(); void pulse.refetch(); void wide.refetch(); }} />
    : (
      <View style={{ gap: 14 }}>
        {rows.length ? <View><T size={16} weight="bold" role="heading" aria-level={2} style={{ marginBottom: 6 }}>{where ? `Happening in ${where}` : 'Happening now'}</T><View style={{ marginHorizontal: -10 }}>{rows.slice(0, 30).map(({ i, p }) => <ItemRow key={i.kind + i.id} item={i} place={scope.city ? undefined : p.name} />)}</View></View> : null}
        {nEvents ? <Button title="Create an event" icon={Plus} variant="soft" full onPress={newEvent} /> : <Invite where={where} onPress={newEvent} />}
        {nEvents ? <Tap onPress={() => router.push((scope.city ? `/events?city=${encodeURIComponent(scope.city)}` : '/events') as any)} style={{ alignSelf: 'center', padding: 8, borderRadius: 10 }}><T size={14} weight="semibold" tone="primary">See all events</T></Tap> : null}
      </View>
    );
  return (
    <View>
      {isDesktop ? (
        <View style={{ flexDirection: 'row', gap: 32 }}><View style={{ width: 380, gap: 22, zIndex: 5 }}>{head}{list}</View><View style={{ flex: 1, minWidth: 0 }}><View style={{ position: 'sticky' as any, top: 16, gap: 10 }}>{globe}{rail}</View></View></View>
      ) : <View style={{ gap: 16 }}>{head}{globe}{rail}{list}</View>}
      {create ? <Suspense fallback={null}><EventForm city={scope.city ?? ''} onClose={() => setCreate(false)} onDone={(e) => router.push(`/events/${e.id}` as any)} /></Suspense> : null}
    </View>
  );
}

function Invite({ where, onPress }: { where: string | null; onPress: () => void }) {
  return (
    <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.card, padding: 22, gap: 8, overflow: 'hidden' }}>
      <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}><CalendarPlus size={23} color="#fff" /></View>
      <T size={20} weight="bold" color="#fff">{where ? `No events in ${where} yet` : 'Put the first event on the globe'}</T>
      <T size={14.5} lh={21} color="rgba(255,255,255,0.86)">{where ? 'Host something and it will light up here for everyone.' : 'Host a meetup, a show or a workshop, and your city lights up for everyone on INFLIQ.'}</T>
      <Tap onPress={onPress} hover="#E9E1FF" style={{ marginTop: 8, height: 44, borderRadius: radius.button, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><T weight="bold" color={gradients.brand[0]}>Create an event</T></Tap>
    </LinearGradient>
  );
}
