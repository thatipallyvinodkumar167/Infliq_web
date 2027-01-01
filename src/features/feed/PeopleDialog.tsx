import React from 'react';
import { View } from 'react-native';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import { Users, type LucideIcon } from 'lucide-react-native';
import type { UserSummary } from '@/api/types';
import { useAuth } from '@/auth/store';
import { Dialog, Empty, ErrorState, Skeleton, UserRow } from '@/ui';
import { FollowButton } from '@/ui/FollowButton';

type Props = { open: boolean; onClose: () => void; title: string; users?: UserSummary[]; queryKey?: QueryKey; load?: () => Promise<UserSummary[]>; emptyTitle?: string; emptyBody?: string; icon?: LucideIcon };
/** List of people with follow buttons: likes, tagged people, story viewers. Pass `users`, or `queryKey` + `load`. */
export default function PeopleDialog({ open, onClose, title, users, queryKey, load, emptyTitle = 'Nobody here yet', emptyBody, icon = Users }: Props) {
  const me = useAuth((s) => s.me);
  const q = useQuery({ queryKey: queryKey ?? ['people', title], queryFn: () => load!(), enabled: open && !users && !!load, staleTime: 15_000 });
  const list = users ?? q.data;
  return (
    <Dialog open={open} onClose={onClose} title={title} width={440}>
      {!list && q.isError ? <ErrorState error={q.error} onRetry={() => { void q.refetch(); }} />
        : !list ? <View aria-busy style={{ gap: 18 }}>{[0, 1, 2, 3].map((i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Skeleton w={44} h={44} r={44} /><View style={{ gap: 7, flex: 1 }}><Skeleton w="45%" /><Skeleton w="30%" h={11} /></View></View>)}</View>
          : list.length === 0 ? <Empty icon={icon} title={emptyTitle} body={emptyBody} />
            : <View style={{ gap: 4 }}>{list.map((u) => <UserRow key={u.id} user={u} right={me ? <FollowButton userId={u.id} username={u.username} /> : undefined} />)}</View>}
    </Dialog>
  );
}
