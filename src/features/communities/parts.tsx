import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Bookmark, Lock, Users } from 'lucide-react-native';
import type { Community } from '@/api/types';
import { plural } from '@/lib/format';
import { gradients, radius, useTheme } from '@/theme';
import { Avatar, Button, Confirm, IconButton, Img, Skeleton, T, Tap } from '@/ui';
import { useCommunityActions, useIsOwner } from './lib';

export const communityHref = (c: Pick<Community, 'id'>) => `/communities/${c.id}`;

export function CommunityIcon({ c: g, size, border }: { c: Community; size: number; border?: string }) {
  const r = Math.round(size * 0.3); const box = { width: size, height: size, borderRadius: r, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <View style={border ? { padding: 3, borderRadius: r + 3, backgroundColor: border } : undefined}>
      {g.iconUrl ? <Img uri={g.iconUrl} alt={`${g.name} icon`} style={[box, g.is_nsfw && !g.isMember ? { filter: 'blur(8px)' } : null]} />
        : <LinearGradient colors={g.iconColor ? [g.iconColor, g.iconColor] : gradients.violet} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={box}><T size={size * 0.42} lh={size * 0.6} weight="bold" color="#fff">{(g.name[0] ?? '#').toUpperCase()}</T></LinearGradient>}
    </View>
  );
}
export function Cover({ c: g, height, blur }: { c: Community; height: number; blur?: boolean }) {
  return (
    <View style={{ height, overflow: 'hidden' }}>
      {g.coverUrl ? <Img uri={g.coverUrl} alt="" style={[StyleSheet.absoluteFill, blur ? { filter: 'blur(22px)', transform: [{ scale: 1.2 }] } : null]} /> : <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
    </View>
  );
}
export const Badge = ({ children, icon }: { children: string; icon?: React.ReactNode }) => { const { c } = useTheme(); return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, borderRadius: 12, paddingHorizontal: 9, backgroundColor: c.elevated }}>{icon}<T size={12} weight="semibold" tone="secondary">{children}</T></View>; };

export function JoinButton({ c: g, size = 'sm', full }: { c: Community; size?: 'sm' | 'md'; full?: boolean }) {
  const a = useCommunityActions(g); const owner = useIsOwner(g); const [ask, setAsk] = useState(false);
  if (owner) return <Button size={size} full={full} variant="secondary" title="You own this" disabled />;
  const pending = !g.isMember && g.joinStatus === 'pending';
  return (<>
    <Button size={size} full={full} loading={a.busy} variant={g.isMember || pending ? 'secondary' : 'primary'} title={g.isMember ? 'Joined' : pending ? 'Requested' : g.is_private ? 'Request to join' : 'Join'}
      onPress={() => (g.isMember ? setAsk(true) : pending ? a.run('cancel') : a.join())} />
    <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={() => { setAsk(false); a.run('leave'); }} title={`Leave ${g.name}?`} body={g.is_private ? 'You will need to ask to join again to see its posts.' : 'You can join again at any time.'} action="Leave" danger />
  </>);
}
export function BookmarkButton({ c: g, bg }: { c: Community; bg?: string }) {
  const { c } = useTheme(); const { bookmark } = useCommunityActions(g);
  return <IconButton size={36} bg={bg} label={g.isBookmarked ? `Remove ${g.name} from saved` : `Save ${g.name}`} onPress={bookmark} icon={<Bookmark size={18} color={g.isBookmarked ? c.primaryText : c.text} fill={g.isBookmarked ? c.primaryText : 'none'} />} />;
}

export function CommunityCard({ community: g }: { community: Community }) {
  const { c } = useTheme(); const people = g.memberPreview ?? []; const more = g.moreMembersCount ?? 0;
  return (
    <View style={{ borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.card, overflow: 'hidden' }}>
      <Tap href={communityHref(g)} aria-label={`Open ${g.name}`} hover={c.hover}>
        <Cover c={g} height={112} blur={g.is_nsfw && !g.isMember} />
        <View style={{ paddingHorizontal: 16, marginTop: -30, gap: 8, minHeight: 154 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}><CommunityIcon c={g} size={56} border={c.card} /></View>
          <View style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T size={16.5} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>{g.name || 'Unnamed community'}</T>{g.is_private ? <Lock size={14} color={c.muted} aria-label="Private" /> : null}{g.is_nsfw ? <Badge>18+</Badge> : null}</View>
            <T size={13} tone="secondary" numberOfLines={1}>{[g.category, g.location].filter(Boolean).join(' · ')}</T>
          </View>
          <T size={14} lh={20} tone="secondary" numberOfLines={2} style={{ minHeight: 40 }}>{g.description || 'No description yet.'}</T>
        </View>
      </Tap>
      <View style={{ position: 'absolute', top: 10, right: 10 }}><BookmarkButton c={g} bg={c.card} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16, paddingTop: 10 }}>
        <View style={{ flexDirection: 'row' }}>{people.slice(0, 3).map((u, i) => <View key={u.id} style={{ marginLeft: i ? -9 : 0, borderRadius: 30, borderWidth: 2, borderColor: c.card }}><Avatar user={u} size={26} /></View>)}</View>
        <T size={13} weight="medium" tone="secondary" numberOfLines={1} style={{ flex: 1 }}>{plural(g.membersCount ?? people.length + more, 'member')}</T>
        <JoinButton c={g} />
      </View>
    </View>
  );
}
export const CommunityCardSkeleton = () => { const { c } = useTheme(); return <View style={{ borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, overflow: 'hidden' }}><Skeleton h={112} r={0} /><View style={{ padding: 16, gap: 10 }}><Skeleton w="60%" h={18} /><Skeleton w="35%" h={12} /><Skeleton h={12} /><Skeleton w="80%" h={12} /><View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}><Skeleton w="40%" h={26} /><Skeleton w={70} h={34} r={10} /></View></View></View>; };

/** Compact row for search results and side lists. */
export function CommunityRow({ community: g }: { community: Community }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.card, paddingRight: 14 }}>
      <Tap href={communityHref(g)} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16 }}>
        <CommunityIcon c={g} size={46} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>{g.name || 'Unnamed community'}</T>{g.is_private ? <Lock size={13} color={c.muted} /> : null}</View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Users size={13} color={c.muted} /><T size={13} tone="secondary" numberOfLines={1}>{[typeof g.membersCount === 'number' ? plural(g.membersCount, 'member') : '', g.category].filter(Boolean).join(' · ')}</T></View>
        </View>
      </Tap>
      {typeof g.isMember === 'boolean' ? <JoinButton c={g} /> : null}
    </View>
  );
}
