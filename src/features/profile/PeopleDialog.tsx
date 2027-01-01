import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Search, Users } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useOffsetList } from '@/api/query';
import type { Profile, UserSummary } from '@/api/types';
import { Dialog, Empty, Field, IconButton, Skeleton, Tabs, UserRow } from '@/ui';
import { X } from 'lucide-react-native';
import { FollowButton } from '@/ui/FollowButton';
import { useTheme } from '@/theme';
import { ListStates } from './ProfileGrids';
import { useDebounced } from './lib';

type Kind = 'followers' | 'following';
export default function PeopleDialog({ user, kind, onKind, onClose }: { user: Profile; kind: Kind; onKind: (k: Kind) => void; onClose: () => void }) {
  const { c } = useTheme(); const router = useRouter();
  const [text, setText] = useState(''); const q = useDebounced(text.trim().replace(/^@/, ''));
  useEffect(() => setText(''), [kind]);
  const list = useOffsetList<UserSummary>(['people', user.id, kind, q], async (p) => {
    // The server also accepts q, which the shared types do not list.
    const query = { ...p, ...(q ? { q } : {}) };
    const rows = kind === 'followers' ? (await api.social.followers(user.id, query)).followers : (await api.social.following(user.id, query)).following;
    return { items: rows };
  }, { limit: 20 });
  // Removed accounts come back as placeholders named "unknown".
  const items = list.items.filter((u) => u.username && u.username !== 'unknown');
  const none = q ? { title: 'No matches', body: `Nobody here matches "${q}".` } : kind === 'followers' ? { title: 'No followers yet', body: 'People who follow this account appear here.' } : { title: 'Not following anyone yet', body: 'Accounts this person follows appear here.' };
  return (
    <Dialog open onClose={onClose} title={`@${user.username}`} width={480}>
      <View style={{ marginTop: -14, marginHorizontal: -20 }}><Tabs tabs={[{ key: 'followers', label: 'Followers' }, { key: 'following', label: 'Following' }]} value={kind} onChange={onKind} /></View>
      <Field label={`Search ${kind}`} icon={Search} value={text} onChangeText={setText} placeholder="Name or username" autoCapitalize="none" autoCorrect={false}
        right={text ? <IconButton size={30} label="Clear search" onPress={() => setText('')} icon={<X size={16} color={c.muted} />} /> : null} />
      <View style={{ minHeight: 320 }}>
        <ListStates list={{ ...list, items }} skeleton={<View style={{ gap: 16, paddingTop: 6 }}>{Array.from({ length: 6 }, (_, i) => <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Skeleton w={44} h={44} r={44} /><View style={{ flex: 1, gap: 7 }}><Skeleton w="45%" /><Skeleton w="30%" h={11} /></View></View>)}</View>}
          empty={<Empty icon={Users} {...none} />}>
          {items.map((u) => <UserRow key={u.id} user={u} onPress={() => { onClose(); router.push(`/u/${u.username}` as any); }} right={<FollowButton userId={u.id} username={u.username} />} />)}
        </ListStates>
      </View>
    </Dialog>
  );
}
