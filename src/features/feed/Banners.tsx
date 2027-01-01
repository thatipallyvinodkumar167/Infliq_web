import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { storage } from '@/lib/storage';
import { gradients } from '@/theme';
import { IconButton, Img, T, Tap } from '@/ui';

const KEY = 'banners.dismissed';
/** One announcement at a time. A dismissed banner stays dismissed on this device. */
export function Banners() {
  const router = useRouter(); const [gone, setGone] = useState<string[]>(() => storage.json<string[]>(KEY, []));
  const { data } = useQuery({ queryKey: ['banners'], queryFn: api.content.banners, staleTime: 10 * 60_000 });
  const b = data?.banners?.find((x) => !gone.includes(x.id));
  if (!b) return null;
  const dismiss = () => { const next = [...gone, b.id].slice(-100); setGone(next); storage.set(KEY, JSON.stringify(next)); };
  const url = b.ctaUrl ?? ''; const inside = /^\/(?!\/)/.test(url); const outside = /^https?:\/\//i.test(url);
  return (
    <View role="region" aria-label="Announcement" style={{ borderRadius: 20, overflow: 'hidden', minHeight: 88, justifyContent: 'center' }}>
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={StyleSheet.absoluteFill} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, paddingRight: 52 }}>
        {b.imageUrl ? <Img uri={b.imageUrl} alt="" style={{ width: 60, height: 60, borderRadius: 14 }} /> : null}
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T size={16} weight="bold" color="#fff">{b.title}</T>{b.message ? <T size={13.5} color="#E3DCFF">{b.message}</T> : null}
          {inside || outside ? <Tap role="link" onPress={() => (inside ? router.push(url as any) : window.open(url, '_blank', 'noopener,noreferrer'))} hover="#EFE8FF" style={{ alignSelf: 'flex-start', marginTop: 8, height: 32, paddingHorizontal: 14, borderRadius: 9, backgroundColor: '#fff', justifyContent: 'center' }}><T size={13} weight="semibold" color="#3A0CA3">{b.ctaLabel || 'Learn more'}</T></Tap> : null}
        </View>
      </View>
      <View style={{ position: 'absolute', top: 8, right: 8 }}><IconButton size={34} label="Dismiss announcement" onPress={dismiss} icon={<X size={17} color="#fff" />} /></View>
    </View>
  );
}
