import React, { Suspense, useState } from 'react';
import { View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ban, BarChart3, Flag, Link2, MapPin, MessageCircle, MoreHorizontal, Settings, Share2, Star, UserMinus, Volume2, VolumeX } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { errorMessage } from '@/api/client';
import type { FollowStats, Profile } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { compact } from '@/lib/format';
import { gradients, useLayout, useTheme } from '@/theme';
import { Avatar, Button, Confirm, IconButton, MenuDialog, Skeleton, T, Tap, toast, VerifiedIcon } from '@/ui';
import { FollowButton } from '@/ui/FollowButton';
import { LinearGradient } from 'expo-linear-gradient';
import { externalLink, safeUrl, setRelation, shareProfile, useRelation, type Rel } from './lib';

const ReportDialog = lazy(() => import('@/features/feed/ReportDialog').then((m) => ({ default: m.ReportDialog })));

type Props = { user: Profile; isOwn: boolean; blocked: boolean; stats?: FollowStats; statsFailed: boolean; counts: { posts: string | null; shorts: string | null } | null; onPeople?: (k: 'followers' | 'following') => void };

export function ProfileHeader({ user, isOwn, blocked, stats, statsFailed, counts, onPeople }: Props) {
  const { c } = useTheme(); const { isMobile } = useLayout(); const router = useRouter(); const gate = useGate();
  const size = isMobile ? 82 : 148;
  const site = safeUrl(user.website);
  const type = user.accountType === 'creator' ? 'Creator' : user.accountType === 'business' ? 'Business' : null;
  const stat = (label: string, value: string | null | undefined, onPress?: () => void, failed?: boolean) => {
    const body = (<>
      {value == null ? (failed ? <T size={18} weight="bold">–</T> : <Skeleton w={26} h={20} />) : <T size={isMobile ? 17 : 18} weight="bold">{value}</T>}
      <T size={isMobile ? 12.5 : 14.5} tone="secondary">{label}</T>
    </>);
    const st = { flexDirection: isMobile ? 'column' : 'row', alignItems: 'center', gap: isMobile ? 0 : 6, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 10, ...(isMobile ? { flex: 1 } : {}) } as const;
    return onPress ? <Tap key={label} onPress={onPress} aria-label={`${value ?? ''} ${label}`.trim()} style={st}>{body}</Tap> : <View key={label} style={st}>{body}</View>;
  };
  const statsRow = (
    <View style={{ flexDirection: 'row', gap: isMobile ? 0 : 18, marginLeft: isMobile ? 0 : -8, flex: isMobile ? 1 : undefined }}>
      {counts ? stat('Posts', counts.posts) : null}
      {stat('Followers', stats && compact(stats.followersCount), onPeople && (() => onPeople('followers')), statsFailed)}
      {stat('Following', stats && compact(stats.followingCount), onPeople && (() => onPeople('following')), statsFailed)}
      {counts ? stat('Shorts', counts.shorts) : null}
    </View>
  );
  const name = (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <T size={isMobile ? 19 : 25} weight="bold" role="heading" aria-level={1} numberOfLines={1} style={{ flexShrink: 1 }}>{user.name || user.username}</T>
        {user.isVerified && <VerifiedIcon size={isMobile ? 18 : 21} />}
        {type ? <View style={{ backgroundColor: c.primarySoft, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 2, marginLeft: 4 }}><T size={12} weight="semibold" tone="primary">{type}</T></View> : null}
      </View>
      <T size={14.5} tone="secondary">@{user.username}</T>
    </View>
  );
  const about = (
    <View style={{ gap: 6 }}>
      {user.bio ? <Bio text={user.bio} /> : null}
      {site || user.location ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6 }}>
          {site ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' }}><Link2 size={16} color={c.primaryText} /><T size={14.5} weight="semibold" tone="primary" numberOfLines={1} {...externalLink(site.href)} style={{ flexShrink: 1 }}>{site.host.replace(/^www\./, '')}{site.pathname === '/' ? '' : site.pathname}</T></View> : null}
          {user.location ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><MapPin size={16} color={c.text2} /><T size={14.5} tone="secondary">{user.location}</T></View> : null}
        </View>
      ) : null}
    </View>
  );
  const btn = isMobile ? { flex: 1, paddingHorizontal: 10 } : undefined;
  const actions = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {isOwn ? <>
        <Button size={isMobile ? 'sm' : 'md'} variant="dark" title="Edit profile" onPress={() => router.push('/edit-profile' as any)} style={btn} />
        <Button size={isMobile ? 'sm' : 'md'} variant="secondary" title="Insights" icon={BarChart3} onPress={() => router.push('/insights' as any)} style={btn} />
        <IconButton label="Share profile" bg={c.elevated} size={isMobile ? 36 : 42} onPress={() => void shareProfile(user.username)} icon={<Share2 size={18} color={c.text} />} />
        <IconButton label="Settings" bg={c.elevated} size={isMobile ? 36 : 42} onPress={() => router.push('/settings' as any)} icon={<Settings size={19} color={c.text} />} />
      </> : <>
        {blocked ? null : <>
          <View style={isMobile ? { flex: 1 } : { minWidth: 120 }}><View style={{ flexDirection: 'row' }}><FollowButton userId={user.id} username={user.username} size={isMobile ? 'sm' : 'md'} full /></View></View>
          <Button size={isMobile ? 'sm' : 'md'} variant="secondary" title="Message" icon={MessageCircle} onPress={() => gate(`message @${user.username}`, () => router.push('/messages' as any))} style={btn} />
        </>}
        <MoreMenu user={user} blocked={blocked} />
      </>}
    </View>
  );
  const avatar = (
    <LinearGradient colors={gradients.ring} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: isMobile ? 3 : 4, borderRadius: size, alignSelf: 'flex-start' }}>
      <View style={{ padding: isMobile ? 2.5 : 4, borderRadius: size, backgroundColor: c.bg }}><Avatar user={user} size={size} /></View>
    </LinearGradient>
  );
  if (isMobile) return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>{avatar}{statsRow}</View>
      {name}{about}{actions}
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 52, paddingHorizontal: 24, paddingTop: 8 }}>
      {avatar}
      <View style={{ flex: 1, minWidth: 0, gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, justifyContent: 'space-between' }}>{name}{actions}</View>
        {statsRow}{about}
      </View>
    </View>
  );
}

const TOKEN = /(https?:\/\/[^\s]+|@[A-Za-z0-9._]{3,40}|#[\p{L}\p{N}_]{1,50})/gu;
/** Bio text with working links, mentions and hashtags. Long bios collapse. */
function Bio({ text }: { text: string }) {
  const { c } = useTheme(); const [open, setOpen] = useState(false);
  const long = text.length > 180 || text.split('\n').length > 4;
  const link = { color: c.primaryText, fontFamily: 'DMSans_500Medium' };
  return (
    <View style={{ maxWidth: 560 }}>
      <T size={15} numberOfLines={long && !open ? 4 : undefined} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } as any}>
        {text.split(TOKEN).map((p, i) => {
          if (i % 2 === 0) return p;
          const tail = /[.,!?;:)]+$/.exec(p)?.[0] ?? ''; const core = tail ? p.slice(0, -tail.length) : p;
          if (core[0] === '@') return <React.Fragment key={i}><Link href={`/u/${core.slice(1)}` as any} style={link}>{core}</Link>{tail}</React.Fragment>;
          if (core[0] === '#') return <React.Fragment key={i}><Link href={`/hashtag/${encodeURIComponent(core.slice(1))}` as any} style={link}>{core}</Link>{tail}</React.Fragment>;
          const u = safeUrl(core);
          return u ? <React.Fragment key={i}><T tone="primary" weight="medium" {...externalLink(u.href)}>{core.replace(/^https?:\/\/(www\.)?/, '')}</T>{tail}</React.Fragment> : p;
        })}
      </T>
      {long ? <Tap hover={false} onPress={() => setOpen(!open)} aria-expanded={open} style={{ alignSelf: 'flex-start', paddingVertical: 3 }}><T size={14} weight="semibold" tone="secondary">{open ? 'Show less' : 'Show more'}</T></Tap> : null}
    </View>
  );
}

function MoreMenu({ user, blocked }: { user: Profile; blocked: boolean }) {
  const { c } = useTheme(); const gate = useGate(); const authed = useAuth((s) => s.status === 'authed');
  const [open, setOpen] = useState(false); const [ask, setAsk] = useState(false); const [report, setReport] = useState(false); const [busy, setBusy] = useState(false);
  const muted = useRelation('muted', user.id, authed && open).on;
  const restricted = useRelation('restricted', user.id, authed && open).on;
  const close = useRelation('closeFriends', user.id, authed && open).on;
  const set = async (rel: Rel, on: boolean, done: string) => {
    setBusy(true);
    try { await setRelation(rel, user, on); toast.success(done); setAsk(false); } catch (e) { toast.error(errorMessage(e)); }
    setBusy(false);
  };
  const at = `@${user.username}`;
  return (<>
    <IconButton label={`More options for ${at}`} bg={c.elevated} onPress={() => setOpen(true)} icon={<MoreHorizontal size={20} color={c.text} />} />
    <MenuDialog open={open} onClose={() => setOpen(false)} items={[
      { label: 'Share profile', icon: Share2, onPress: () => void shareProfile(user.username) },
      !blocked && { label: close ? 'Remove from close friends' : 'Add to close friends', icon: Star, onPress: () => gate('manage close friends', () => void set('closeFriends', !close, close ? `${at} removed from close friends` : `${at} added to close friends`)) },
      !blocked && { label: muted ? 'Unmute' : 'Mute', icon: muted ? Volume2 : VolumeX, onPress: () => gate('mute accounts', () => void set('muted', !muted, muted ? `${at} unmuted` : `${at} muted`)) },
      !blocked && { label: restricted ? 'Remove restriction' : 'Restrict', icon: UserMinus, onPress: () => gate('restrict accounts', () => void set('restricted', !restricted, restricted ? `${at} is no longer restricted` : `${at} restricted`)) },
      { label: 'Report', icon: Flag, danger: true, onPress: () => gate('report accounts', () => setReport(true)) },
      { label: blocked ? 'Unblock' : 'Block', icon: Ban, danger: true, onPress: () => gate('block accounts', () => (blocked ? void set('blocked', false, `${at} unblocked`) : setAsk(true))) },
    ]} />
    <Confirm open={ask} onClose={() => setAsk(false)} loading={busy} danger title={`Block ${at}?`} body="You will stop seeing each other's posts. They are not told that you blocked them." action="Block" onConfirm={() => void set('blocked', true, `${at} blocked`)} />
    {report ? <Suspense fallback={null}><ReportDialog open onClose={() => setReport(false)} targetType="user" targetId={user.id} /></Suspense> : null}
  </>);
}
