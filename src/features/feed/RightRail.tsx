import React from 'react';
import { ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import type { UserSummary } from '@/api/types';
import { useAuth } from '@/auth/store';
import { plural } from '@/lib/format';
import { gradients, useTheme } from '@/theme';
import { Avatar, Card, LogoMark, Skeleton, T, Tap, UserRow, Username } from '@/ui';
import { AvatarLink } from '@/features/feed/AvatarLink';
import { FollowButton } from '@/ui/FollowButton';

const LINKS = [['About', '/settings/about'], ['Privacy', '/settings/policy/privacy-policy'], ['Terms', '/settings/policy/terms-of-use'], ['Help', '/settings/help']] as const;
export const useSuggestions = () => {
  const authed = useAuth((s) => s.status === 'authed');
  return useQuery({ queryKey: ['suggestions'], queryFn: api.social.suggestions, enabled: authed, staleTime: 5 * 60_000 });
};
const Heading = ({ children }: { children: string }) => <T size={15} weight="bold" role="heading" aria-level={2} style={{ marginBottom: 6 }}>{children}</T>;

/** Invitation for guests: a card in the rail, a slim bar above the feed on smaller screens. */
export function JoinCard({ slim }: { slim?: boolean }) {
  const r = useRouter();
  return (
    <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: slim ? 16 : 20, gap: slim ? 12 : 14, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', right: -26, top: -22, opacity: 0.12, pointerEvents: 'none' }}><LogoMark size={150} color="#fff" /></View>
      <View style={{ gap: 4 }}><T size={slim ? 18 : 21} weight="bold" color="#fff">See more of what you love</T><T size={14} color="#DCD5F8">Follow creators, watch stories and share your own.</T></View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Tap href="/signup" hover="#EFE8FF" style={{ height: 40, paddingHorizontal: 18, borderRadius: 11, backgroundColor: '#fff', justifyContent: 'center' }}><T size={14} weight="bold" color="#3A0CA3">Create account</T></Tap>
        <Tap onPress={() => r.push('/login' as any)} hover="rgba(255,255,255,0.26)" style={{ height: 40, paddingHorizontal: 18, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center' }}><T size={14} weight="semibold" color="#fff">Log in</T></Tap>
      </View>
    </LinearGradient>
  );
}

/** Sideways creator cards for an empty home feed. */
export function SuggestedCreators() {
  const { c } = useTheme(); const { data, isPending, isError } = useSuggestions();
  if (isError || (!isPending && !data?.suggestions.length)) return null;
  return (
    <View>
      <Heading>Creators to follow</Heading>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
        {isPending ? [0, 1, 2, 3].map((i) => <Skeleton key={i} w={156} h={190} r={20} />) : data!.suggestions.slice(0, 12).map((u) => (
          <View key={u.id} style={{ width: 156, alignItems: 'center', gap: 8, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.card }}>
            <AvatarLink user={u} size={68} />
            <View style={{ alignItems: 'center', maxWidth: '100%' }}><Username user={u} size={14} /><T size={12.5} tone="secondary" numberOfLines={1}>{plural(u.followersCount ?? 0, 'follower')}</T></View>
            <FollowButton userId={u.id} username={u.username} />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** Desktop side column. `authors` are people from the loaded feed, offered to guests, who have no suggestions endpoint. */
export function RightRail({ authors }: { authors: UserSummary[] }) {
  const { me, status } = useAuth(); const s = useSuggestions();
  const tags = useQuery({ queryKey: ['hashtags', 'trending'], queryFn: api.hashtags.trending, staleTime: 5 * 60_000 });
  const people = status === 'guest' ? authors.slice(0, 5).map((u) => ({ u, sub: u.name })) : (s.data?.suggestions ?? []).slice(0, 5).map((u) => ({ u: u as UserSummary, sub: u.followersCount ? plural(u.followersCount, 'follower') : u.name }));
  const waiting = status === 'loading' || (status === 'authed' && s.isPending);
  const hot = (tags.data?.hashtags ?? []).slice(0, 6);
  return (
    <View role="complementary" aria-label="Suggestions" style={{ width: 340, position: 'sticky' as any, top: 28, alignSelf: 'flex-start', gap: 18, maxHeight: 'calc(100vh - 44px)' as any, overflowY: 'auto', scrollbarWidth: 'none' } as any}>
      {status === 'guest' ? <JoinCard /> : me ? <UserRow user={me} subtitle={me.name || 'View your profile'} /> : <PersonSkeleton />}
      {waiting || people.length ? (
        <Card><Heading>{status === 'guest' ? 'Creators in this feed' : 'Suggested for you'}</Heading>
          {waiting ? [0, 1, 2, 3].map((i) => <PersonSkeleton key={i} />) : people.map(({ u, sub }) => <UserRow key={u.id} user={u} subtitle={sub} right={<FollowButton userId={u.id} username={u.username} />} />)}
        </Card>
      ) : null}
      {hot.length ? (
        <Card><Heading>Trending hashtags</Heading>
          {hot.map((h) => { const t = h.tag.replace(/^#/, ''); return <Tap key={t} href={`/hashtag/${encodeURIComponent(t)}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 8, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 12 }}><T size={14.5} weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>#{t}</T><T size={12.5} tone="secondary">{plural(h.postsCount, 'post')}</T></Tap>; })}
        </Card>
      ) : null}
      <View style={{ paddingHorizontal: 4, gap: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>{LINKS.map(([t, h]) => <Link key={h} href={h as any}><T size={12.5} tone="secondary">{t}</T></Link>)}</View>
        <T size={12.5} tone="secondary">© {new Date().getFullYear()} INFLIQ</T>
      </View>
    </View>
  );
}
const PersonSkeleton = () => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}><Skeleton w={44} h={44} r={44} /><View style={{ flex: 1, gap: 7 }}><Skeleton w="55%" /><Skeleton w="35%" h={11} /></View></View>;
