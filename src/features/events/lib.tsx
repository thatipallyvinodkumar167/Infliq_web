import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CalendarCheck, CalendarDays, MapPin, Users } from 'lucide-react-native';
import type { EventItem, UserSummary } from '@/api/types';
import { plural } from '@/lib/format';
import { gradients, radius, useTheme } from '@/theme';
import { Img, Skeleton, T, Tap } from '@/ui';

/** The server names the author of an event `organizer`. */
export type FullEvent = EventItem & { organizer?: UserSummary | null; organizer_id?: string };
export const hostOf = (e: FullEvent) => e.organizer ?? e.author ?? null;
export const EVENT_CATEGORIES = ['meetup', 'music', 'tech', 'art', 'food', 'sports', 'workshop', 'festival', 'business', 'other'];
export const nice = (s?: string | null) => (s ? s[0].toUpperCase() + s.slice(1) : '');

export function priceText(e: Pick<EventItem, 'price_minor' | 'currency'>) {
  const minor = Number(e.price_minor || 0); if (!minor) return 'Free';
  const currency = e.currency || 'INR'; const whole = minor % 100 === 0;
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(minor / 100); } catch { return `${currency} ${minor / 100}`; }
}
export const isOver = (e: EventItem) => new Date(e.ends_at || e.starts_at).getTime() < Date.now();
export const spotsLeft = (e: EventItem) => (e.capacity ? Math.max(0, e.capacity - (e.attendeesCount ?? 0)) : null);

export function eventIcs(e: EventItem) {
  const at = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//INFLIQ//Events//EN', 'BEGIN:VEVENT', `UID:${e.id}@infliq`, `DTSTAMP:${at(new Date().toISOString())}`, `DTSTART:${at(e.starts_at)}`, ...(e.ends_at ? [`DTEND:${at(e.ends_at)}`] : []), `SUMMARY:${esc(e.title)}`, ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []), ...(e.venue || e.city ? [`LOCATION:${esc([e.venue, e.city].filter(Boolean).join(', '))}`] : []), `URL:${window.location.origin}/events/${e.id}`, 'END:VEVENT', 'END:VCALENDAR'];
  // Calendar lines may be at most 75 bytes; longer ones continue on a line that starts with a space.
  const enc = new TextEncoder();
  const fold = (l: string) => { let out = '', n = 0; for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += ch; n += b; } return out; };
  const a = document.createElement('a'); const url = URL.createObjectURL(new Blob([lines.map(fold).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' }));
  a.href = url; a.download = `${e.title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) || 'event'}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function EventCover({ e, height }: { e: EventItem; height: number }) {
  return (
    <View style={{ height, overflow: 'hidden' }}>
      {e.cover_url ? <Img uri={e.cover_url} alt={e.title} style={StyleSheet.absoluteFill} /> : <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}><CalendarDays size={Math.min(64, height * 0.34)} color="rgba(255,255,255,0.55)" strokeWidth={1.5} /></LinearGradient>}
    </View>
  );
}
export function DateTile({ iso }: { iso: string }) {
  const { c } = useTheme(); const d = new Date(iso);
  return <View style={{ width: 52, borderRadius: 14, overflow: 'hidden', backgroundColor: c.card, alignItems: 'center', paddingBottom: 5 }}><View style={{ backgroundColor: c.primary, width: '100%', alignItems: 'center', paddingVertical: 1 }}><T size={11} weight="bold" color={c.onPrimary}>{d.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}</T></View><T size={20} lh={25} weight="bold">{d.getDate()}</T></View>;
}
export function EventCard({ e }: { e: EventItem }) {
  const { c } = useTheme(); const left = spotsLeft(e); const over = isOver(e);
  return (
    <Tap href={`/events/${e.id}`} aria-label={`Open ${e.title}`} style={{ borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.card, overflow: 'hidden' }}>
      <EventCover e={e} height={168} />
      <View style={{ position: 'absolute', top: 12, left: 12 }}><DateTile iso={e.starts_at} /></View>
      <View style={{ position: 'absolute', top: 12, right: 12, borderRadius: 14, paddingHorizontal: 11, height: 28, justifyContent: 'center', backgroundColor: c.card }}><T size={13} weight="bold">{priceText(e)}</T></View>
      <View style={{ padding: 16, gap: 6 }}>
        <T size={13} weight="semibold" tone="primary">{new Date(e.starts_at).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</T>
        <T size={17} weight="bold" numberOfLines={2}>{e.title}</T>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><MapPin size={14} color={c.muted} /><T size={13.5} tone="secondary" numberOfLines={1} style={{ flex: 1 }}>{[e.venue, e.city].filter(Boolean).join(', ') || 'Location to be announced'}</T></View>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Users size={14} color={c.muted} /><T size={13.5} tone="secondary" style={{ flex: 1 }}>{plural(e.attendeesCount ?? 0, 'person', 'people')} going</T>
          {e.isBooked ? <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}><CalendarCheck size={14} color={c.success} /><T size={13} weight="semibold" tone="success">You are going</T></View> : over ? <T size={13} tone="secondary">Ended</T> : left === 0 ? <T size={13} weight="semibold" tone="danger">Sold out</T> : left !== null && left <= 10 ? <T size={13} weight="semibold" color={c.warning}>{left} left</T> : null}</View>
      </View>
    </Tap>
  );
}
export const EventCardSkeleton = () => { const { c } = useTheme(); return <View style={{ borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, overflow: 'hidden' }}><Skeleton h={168} r={0} /><View style={{ padding: 16, gap: 10 }}><Skeleton w="40%" h={12} /><Skeleton w="80%" h={18} /><Skeleton w="60%" h={12} /></View></View>; };
