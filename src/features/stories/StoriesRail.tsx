import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import type { Story } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { useOverlays } from '@/shell/nav';
import { gradients, useLayout, useTheme } from '@/theme';
import { Avatar, IconButton, Img, mediaThumb, Skeleton, T, Tap } from '@/ui';
import { reducedMotion } from '@/features/feed/lib';
import { Motion } from '@/features/feed/motion';
import { useStories } from './useStories';

function Face({ story, avatar }: { story?: Story; avatar?: string | null }) {
  const thumb = story ? mediaThumb(story) : avatar;
  return (<>
    {thumb ? <Img uri={thumb} alt="" style={[StyleSheet.absoluteFill, !story && ({ filter: 'blur(14px) saturate(1.2)', transform: 'scale(1.25)' } as any)]} />
      : <LinearGradient colors={gradients.brand} style={[StyleSheet.absoluteFill, { padding: 10, justifyContent: 'center' }]}>{story?.caption ? <T size={12} weight="semibold" color="#fff" numberOfLines={4} align="center">{story.caption}</T> : null}</LinearGradient>}
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none', backgroundImage: 'linear-gradient(180deg, rgba(6,6,20,.32), rgba(6,6,20,0) 38%, rgba(6,6,20,0) 55%, rgba(6,6,20,.74))' } as any]} />
  </>);
}

/** Portrait story cards, one per author. Hidden for guests when there is nothing to watch. */
export function StoriesRail() {
  const { c } = useTheme(); const { isMobile } = useLayout(); const me = useAuth((s) => s.me); const status = useAuth((s) => s.status);
  const gate = useGate(); const setCreate = useOverlays((s) => s.setCreate); const { groups, isPending, isError, refetch } = useStories();
  const rail = useRef<HTMLDivElement>(null); const [edge, setEdge] = useState({ left: false, right: false });
  const w = isMobile ? 92 : 108; const h = isMobile ? 128 : 152;
  const measure = () => { const r = rail.current; if (r) setEdge({ left: r.scrollLeft > 4, right: r.scrollLeft + r.clientWidth < r.scrollWidth - 4 }); };
  useEffect(() => { measure(); window.addEventListener('resize', measure); return () => window.removeEventListener('resize', measure); }, [groups.length, isPending]);
  if (status === 'guest' && !groups.length) return null;
  const mine = groups.find((g) => g.own); const others = groups.filter((g) => !g.own);
  const slide = (d: number) => rail.current?.scrollBy({ left: d * rail.current.clientWidth * 0.8, behavior: reducedMotion() ? 'auto' : 'smooth' });
  const add = () => gate('add a story', () => setCreate(true));
  const card = { width: w, height: h, borderRadius: 20, overflow: 'hidden', backgroundColor: c.elevated } as const;
  const name = (t: string) => <T size={12} weight="semibold" color="#fff" numberOfLines={1} style={{ position: 'absolute', left: 9, right: 9, bottom: 7 }}>{t}</T>;
  const arrow = (side: 'left' | 'right') => <View style={{ position: 'absolute', [side]: 6, top: h / 2 - 17 } as any}><IconButton size={34} bg={c.card} label={side === 'left' ? 'Earlier stories' : 'More stories'} onPress={() => slide(side === 'left' ? -1 : 1)} style={{ boxShadow: `0 4px 14px ${c.shadow}` } as any} icon={side === 'left' ? <ChevronLeft size={19} color={c.text} /> : <ChevronRight size={19} color={c.text} />} /></View>;
  return (
    <View role="region" aria-label="Stories">
      <Motion />
      <div ref={rail} className="iq-rail" onScroll={measure} style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollbarWidth: 'none', padding: isMobile ? '0 14px' : 0 }}>
        {status !== 'guest' ? (
          <View style={{ width: w, height: h, flexShrink: 0 }}>
            {mine ? <Tap href={`/stories/${mine.user.username}`} hover={false} aria-label="Watch your story" style={card}><Face story={mine.items[mine.items.length - 1]} />{name('Your story')}</Tap>
              : <Tap onPress={add} hover={false} aria-label="Add to your story" style={card}><Face avatar={me?.avatar} />{name('Your story')}</Tap>}
            <View style={{ position: 'absolute', top: 7, left: 7, pointerEvents: 'none' }}><Avatar user={me} size={26} ring={mine ? (mine.unseen ? 'unseen' : 'seen') : undefined} /></View>
            <View style={{ position: 'absolute', right: 7, bottom: 28 }}><IconButton size={28} label="Add to your story" bg={c.primary} onPress={add} style={{ borderWidth: 2, borderColor: '#fff' }} icon={<Plus size={15} color="#fff" strokeWidth={3} />} /></View>
          </View>
        ) : null}
        {isPending ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} w={w} h={h} r={20} style={{ flexShrink: 0 }} />) : others.map((g) => (
          <Tap key={g.user.id} href={`/stories/${g.user.username}`} hover={false} aria-label={`${g.user.username}'s story${g.unseen ? ', new' : ', seen'}`} style={[card, { flexShrink: 0 }]}>
            <Face story={g.items.find((s) => !s.hasSeen) ?? g.items[g.items.length - 1]} />
            <View style={{ position: 'absolute', top: 7, left: 7 }}><Avatar user={g.user} size={26} ring={g.unseen ? 'unseen' : 'seen'} /></View>
            {name(g.user.username)}
          </Tap>
        ))}
        {isError ? <Tap onPress={() => { void refetch(); }} style={{ height: h, width: 170, flexShrink: 0, borderRadius: 20, borderWidth: 1, borderColor: c.hairline, alignItems: 'center', justifyContent: 'center', padding: 14 }}><T size={13} align="center" tone="secondary">Stories could not be loaded.</T><T size={13} weight="semibold" tone="primary">Try again</T></Tap> : null}
      </div>
      {!isMobile && edge.left ? arrow('left') : null}{!isMobile && edge.right ? arrow('right') : null}
    </View>
  );
}
