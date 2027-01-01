import React from 'react';
import { View } from 'react-native';
import { CalendarDays, ChevronRight, Image as ImageIcon, MapPin } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { Img, T, Tap, VerifiedIcon } from '@/ui';
import type { Place, PulseItem } from './geo';

export function Thumb({ item, size }: { item: PulseItem; size: number }) {
  const { c } = useTheme(); const I = item.kind === 'event' ? CalendarDays : ImageIcon; const st = { width: size, height: size, borderRadius: Math.round(size * 0.26) };
  return item.image ? <Img uri={item.image} alt={item.title} style={st} /> : <View style={[st, { backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }]}><I size={size * 0.42} color={c.primaryText} /></View>;
}
export const countText = (p: Place) => { const posts = p.items.length - p.events; return [p.events ? `${p.events} event${p.events === 1 ? '' : 's'}` : '', posts ? `${posts} post${posts === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · '); };

export function ItemRow({ item, place }: { item: PulseItem; place?: string }) {
  const { c } = useTheme();
  return (
    <Tap href={item.href} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16 }}>
      <Thumb item={item} size={58} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight="semibold" numberOfLines={1}>{item.title}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T size={13} tone={item.kind === 'event' ? 'primary' : 'secondary'} weight={item.kind === 'event' ? 'semibold' : 'regular'} numberOfLines={1} style={{ flexShrink: 1 }}>{item.subtitle}</T>{item.verified ? <VerifiedIcon size={13} /> : null}</View>
        {place ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><MapPin size={12} color={c.muted} /><T size={12.5} tone="secondary" numberOfLines={1}>{place}</T></View> : null}
      </View>
      <ChevronRight size={17} color={c.muted} />
    </Tap>
  );
}
/** Floating card over a marker. */
export function PlaceCard({ place }: { place: Place }) {
  const { c } = useTheme();
  return (
    <View style={{ borderRadius: 18, backgroundColor: c.card, borderWidth: 1, borderColor: c.hairline, padding: 4, boxShadow: `0 14px 34px ${c.shadow}` } as any}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingTop: 8 }}><MapPin size={13} color={c.primaryText} /><T size={13} weight="bold" numberOfLines={1} style={{ flex: 1 }}>{place.name}</T><T size={12} tone="secondary">{countText(place)}</T></View>
      {place.items.slice(0, 2).map((i) => <ItemRow key={i.kind + i.id} item={i} />)}
    </View>
  );
}
