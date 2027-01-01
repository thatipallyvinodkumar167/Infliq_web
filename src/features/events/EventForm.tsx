import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Building2, IndianRupee, MapPin, Users } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { EventItem } from '@/api/types';
import { useTheme } from '@/theme';
import { Button, Chip, Dialog, Field, T, Tap, toast } from '@/ui';
import { CoverPicker, useShot } from '../communities/CommunityForm';
import { findCity, searchGeo } from '../pulse/geo';
import { DateField, localNow, toIso } from './DateField';
import { EVENT_CATEGORIES, nice } from './lib';

export default function EventForm({ onClose, onDone, city: startCity = '' }: { onClose: () => void; onDone?: (e: EventItem) => void; city?: string }) {
  const { c } = useTheme(); const cover = useShot(); const [tried, setTried] = useState(false);
  const [title, setTitle] = useState(''); const [description, setDescription] = useState(''); const [category, setCategory] = useState('meetup'); const [venue, setVenue] = useState(''); const [city, setCity] = useState(startCity);
  const [starts, setStarts] = useState(''); const [ends, setEnds] = useState(''); const [capacity, setCapacity] = useState(''); const [price, setPrice] = useState('');
  const known = findCity(city); const hits = city && !known ? searchGeo(city).filter((h) => h.kind === 'city').slice(0, 4) : [];
  const s = toIso(starts), e = ends ? toIso(ends) : null; const now = Date.now();
  const err = {
    title: title.trim().length < 2 ? 'Give your event a title.' : null,
    starts: !s ? 'Choose when it starts.' : new Date(s).getTime() < now ? 'Choose a time in the future.' : null,
    ends: ends && !e ? 'Choose a valid time.' : e && s && e <= s ? 'It must end after it starts.' : null,
    city: city.trim() ? null : 'Add a city so people can find it on the globe.',
    capacity: capacity && !(/^\d+$/.test(capacity) && Number(capacity) > 0 && Number(capacity) <= 1_000_000) ? 'Use a whole number above 0.' : null,
    price: price && !(/^\d+(\.\d{1,2})?$/.test(price) && Number(price) <= 1_000_000) ? 'Use an amount such as 499 or 499.50.' : null,
  };
  const show = (k: keyof typeof err) => (tried ? err[k] : null);
  const save = useMutation({
    mutationFn: () => api.events.create({
      title: title.trim(), startsAt: s!, description: description.trim(), category, venue: venue.trim(), city: known?.name ?? city.trim(), currency: 'INR', priceMinor: Math.round(Number(price || 0) * 100),
      ...(known ? { lat: known.lat, lng: known.lng } : {}), ...(e ? { endsAt: e } : {}), ...(capacity ? { capacity: Number(capacity) } : {}), ...(cover.url ? { coverUrl: cover.url } : {}),
    }),
    onSuccess: ({ event }) => { void queryClient.invalidateQueries({ queryKey: ['events'] }); toast.success('Event created'); onClose(); onDone?.(event); },
  });
  const submit = () => { setTried(true); if (!Object.values(err).some(Boolean) && !cover.busy) save.mutate(); };
  return (
    <Dialog open onClose={onClose} title="Create an event" width={580} footer={<View style={{ gap: 10 }}>{save.isError ? <T size={13.5} tone="danger" role="alert">{errorMessage(save.error)}</T> : tried && Object.values(err).some(Boolean) ? <T size={13.5} tone="danger" role="alert">Check the highlighted fields.</T> : null}<Button title="Create event" full size="lg" loading={save.isPending} disabled={cover.busy} onPress={submit} /></View>}>
      <CoverPicker shot={cover} label="event cover" height={160} />
      <Field label="Title" value={title} onChangeText={setTitle} maxLength={200} placeholder="Creators meetup" error={show('title')} />
      <View style={{ gap: 8 }}><T size={13} weight="medium" tone="secondary">Category</T><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{EVENT_CATEGORIES.map((x) => <Chip key={x} label={nice(x)} active={x === category} onPress={() => setCategory(x)} />)}</ScrollView></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <DateField label="Starts" value={starts} onChange={setStarts} min={localNow()} error={show('starts')} />
        <DateField label="Ends (optional)" value={ends} onChange={setEnds} min={starts || localNow()} error={show('ends')} />
      </View>
      <View style={{ gap: 6 }}>
        <Field label="City" icon={MapPin} value={city} onChangeText={setCity} maxLength={120} placeholder="Hyderabad" error={show('city')} hint={known ? `Will appear on the globe in ${known.name}, ${known.country}` : city.trim().length > 1 && !hits.length ? 'This city is not on the globe yet. The event will still be listed.' : undefined} />
        {hits.length ? <View style={{ borderWidth: 1, borderColor: c.hairline, borderRadius: 14, overflow: 'hidden' }}>{hits.map((h) => <Tap key={`${h.name}${h.country}`} onPress={() => setCity(h.name)} style={{ paddingHorizontal: 14, height: 42, justifyContent: 'center' }}><T size={14}>{h.name}, {h.country}</T></Tap>)}</View> : null}
      </View>
      <Field label="Venue (optional)" icon={Building2} value={venue} onChangeText={setVenue} maxLength={200} placeholder="Name or address" />
      <Field label="Description (optional)" value={description} onChangeText={setDescription} maxLength={2000} multiline placeholder="What should people know before they come?" hint={`${description.length}/2000`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 200 }}><Field label="Capacity (optional)" icon={Users} value={capacity} onChangeText={setCapacity} inputMode="numeric" placeholder="No limit" error={show('capacity')} /></View>
        <View style={{ flex: 1, minWidth: 200 }}><Field label="Price per person in INR" icon={IndianRupee} value={price} onChangeText={setPrice} inputMode="decimal" placeholder="Free" error={show('price')} /></View>
      </View>
    </Dialog>
  );
}
