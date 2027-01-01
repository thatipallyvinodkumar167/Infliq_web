import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ban, Clock, Heart, ShieldMinus, UserPlus, VolumeX, type LucideIcon } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import type { UserSummary } from '@/api/types';
import { serverMessage, useDebounced } from '@/features/auth/util';
import { timeAgo } from '@/lib/format';
import { Button, Chip, Confirm, Dialog, Empty, ErrorState, T, toast, UserRow } from '@/ui';
import { RowsSkeleton, SearchBox, SettingsPage, useLast } from './parts';

type Item = { user: UserSummary; requestId?: string; at?: string };
type ListKey = 'requests' | 'sent' | 'close' | 'blocked' | 'muted' | 'restricted';
type Def = {
  label: string; about: string; icon: LucideIcon; empty: string; load: () => Promise<Item[]>;
  remove: { label: string; done: string; run: (i: Item) => Promise<unknown>; ask?: string };
  add?: { label: string; done: string; run: (id: string) => Promise<unknown>; ask?: string };
};
/** Deleted accounts come back as a bare id, and requests from them as null. */
const items = (l: (UserSummary | null)[]): Item[] => l.filter((u): u is UserSummary => !!u).map((user) => ({ user }));
const LISTS: Record<ListKey, Def> = {
  requests: { label: 'Requests', about: 'People asking to follow you.', icon: UserPlus, empty: 'No one is waiting for an answer.', load: async () => (await api.social.incoming()).requests.flatMap((r) => (r.requester ? [{ user: r.requester, requestId: r.id, at: r.created_at }] : [])),
    remove: { label: 'Decline', done: 'Request declined', run: (i) => api.social.reject(i.requestId!) } },
  sent: { label: 'Sent', about: 'Requests you sent that are still waiting.', icon: Clock, empty: 'You have no requests waiting.', load: async () => items((await api.social.outgoing()).requests.map((r) => r.recipient)),
    remove: { label: 'Cancel', done: 'Request cancelled', run: (i) => api.social.cancelRequest(i.user.id) } },
  close: { label: 'Close friends', about: 'Your smaller circle. People are not told when you add or remove them.', icon: Heart, empty: 'Add the people you are closest to.', load: async () => items((await api.social.closeFriends()).closeFriends),
    remove: { label: 'Remove', done: 'Removed from close friends', run: (i) => api.social.removeCloseFriend(i.user.id) }, add: { label: 'Add', done: 'Added to close friends', run: api.social.addCloseFriend } },
  blocked: { label: 'Blocked', about: 'They cannot follow you or send you requests.', icon: Ban, empty: 'You have not blocked anyone.', load: async () => items((await api.social.blocked()).blocked),
    remove: { label: 'Unblock', done: 'Unblocked', run: (i) => api.social.unblock(i.user.id), ask: 'They will be able to find and follow you again. You will not be following each other.' }, add: { label: 'Block', done: 'Blocked', run: api.social.block, ask: 'You will stop following each other, and they will not be able to follow you. They are not told.' } },
  muted: { label: 'Muted', about: 'You still follow them, but their posts stay out of your way. They are not told.', icon: VolumeX, empty: 'You have not muted anyone.', load: async () => items((await api.social.muted()).muted),
    remove: { label: 'Unmute', done: 'Unmuted', run: (i) => api.social.unmute(i.user.id) }, add: { label: 'Mute', done: 'Muted', run: api.social.mute } },
  restricted: { label: 'Restricted', about: 'Limit how someone can interact with you without blocking them.', icon: ShieldMinus, empty: 'You have not restricted anyone.', load: async () => items((await api.social.restricted()).restricted),
    remove: { label: 'Unrestrict', done: 'Restriction removed', run: (i) => api.social.unrestrict(i.user.id) }, add: { label: 'Restrict', done: 'Restricted', run: api.social.restrict } },
};
const KEYS = Object.keys(LISTS) as ListKey[];
const nameOf = (u: UserSummary) => (u.username ? `@${u.username}` : 'this account');

export default function ConnectionsScreen() {
  const router = useRouter(); const param = useLocalSearchParams<{ list?: string }>().list as ListKey;
  const key = KEYS.includes(param) ? param : 'requests';
  return (
    <SettingsPage title="Connections" subtitle="Manage the people around your account.">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 18 }} contentContainerStyle={{ gap: 8, padding: 2 }}>
        {KEYS.map((k) => <Chip key={k} label={LISTS[k].label} active={k === key} onPress={() => router.setParams({ list: k })} />)}
      </ScrollView>
      <List key={key} k={key} />
    </SettingsPage>
  );
}

function List({ k }: { k: ListKey }) {
  const def = LISTS[k]; const qc = useQueryClient(); const qk = ['connections', k];
  const q = useQuery({ queryKey: qk, queryFn: def.load });
  const [adding, setAdding] = useState(false); const [ask, setAsk] = useState<Item | null>(null); const [filter, setFilter] = useState(''); const asked = useLast(ask);
  const drop = (id: string) => qc.setQueryData<Item[]>(qk, (l) => l?.filter((x) => x.user.id !== id));
  const settle = (id: string) => { void qc.invalidateQueries({ queryKey: ['stats', id] }); void qc.invalidateQueries({ queryKey: ['feed'] }); };
  const act = async (i: Item, run: () => Promise<unknown>, done: string, undo?: () => Promise<unknown>) => {
    const prev = qc.getQueryData<Item[]>(qk);
    drop(i.user.id);
    try {
      await run(); settle(i.user.id);
      toast.success(done, undo && { label: 'Undo', run: () => void undo().then(() => q.refetch()).catch((e) => toast.error(serverMessage(e))) });
    } catch (e) { qc.setQueryData(qk, prev); toast.error(serverMessage(e)); void q.refetch(); }
  };
  const remove = (i: Item) => act(i, () => def.remove.run(i), def.remove.done, def.add && !def.remove.ask ? () => def.add!.run(i.user.id) : undefined);
  const f = filter.trim().toLowerCase();
  const shown = q.data?.filter((i) => !f || `${i.user.username} ${i.user.name}`.toLowerCase().includes(f)) ?? [];
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}><T tone="secondary" size={14} style={{ flex: 1 }}>{def.about}</T>{def.add ? <Button size="sm" variant="soft" title={def.add.label === 'Add' ? 'Add people' : `${def.add.label} someone`} onPress={() => setAdding(true)} /> : null}</View>
      {(q.data?.length ?? 0) > 8 ? <SearchBox value={filter} onChange={setFilter} placeholder={`Search ${def.label.toLowerCase()}`} /> : null}
      {q.error && !q.data ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isPending ? <RowsSkeleton rows={4} /> : !q.data?.length ? <Empty icon={def.icon} title={def.empty} /> : (
        <View style={{ gap: 2 }}>
          {shown.map((i) => (
            <UserRow key={i.user.id} user={i.user.username ? i.user : { ...i.user, username: 'Unavailable account', name: '' }} subtitle={i.at ? `${i.user.name}  ·  ${timeAgo(i.at)}` : undefined} onPress={i.user.username ? undefined : () => {}}
              right={<View style={{ flexDirection: 'row', gap: 8 }}>
                {k === 'requests' ? <Button size="sm" title="Accept" onPress={() => void act(i, () => api.social.accept(i.requestId!), `${nameOf(i.user)} now follows you`)} /> : null}
                <Button size="sm" variant="secondary" title={def.remove.label} onPress={() => (def.remove.ask ? setAsk(i) : void remove(i))} />
              </View>} />
          ))}
          {shown.length === 0 ? <T tone="secondary" align="center" style={{ padding: 24 }}>No one here matches that search.</T> : null}
        </View>
      )}
      <Confirm open={!!ask} onClose={() => setAsk(null)} onConfirm={() => { const i = ask!; setAsk(null); void remove(i); }} title={asked ? `${def.remove.label} ${nameOf(asked.user)}?` : ''} body={def.remove.ask ?? ''} action={def.remove.label} />
      {adding && def.add ? <AddDialog def={def} have={new Set(q.data?.map((i) => i.user.id))} onClose={() => setAdding(false)} onAdded={(u) => { qc.setQueryData<Item[]>(qk, (l) => [{ user: u }, ...(l ?? [])]); settle(u.id); }} /> : null}
    </View>
  );
}

function AddDialog({ def, have, onClose, onAdded }: { def: Def; have: Set<string>; onClose: () => void; onAdded: (u: UserSummary) => void }) {
  const add = def.add!;
  const [text, setText] = useState(''); const term = useDebounced(text.trim(), 300);
  const [ask, setAsk] = useState<UserSummary | null>(null); const [busy, setBusy] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['users', 'search', term], queryFn: ({ signal }) => api.users.search(term, signal), enabled: term.length > 0 });
  const run = async (u: UserSummary) => { setBusy(u.id); try { await add.run(u.id); onAdded(u); toast.success(add.done); setAsk(null); } catch (e) { toast.error(serverMessage(e)); } finally { setBusy(null); } };
  if (ask) return <Confirm open onClose={() => setAsk(null)} onConfirm={() => void run(ask)} loading={!!busy} danger title={`${add.label} ${nameOf(ask)}?`} body={add.ask ?? ''} action={add.label} />;
  return (
    <Dialog open onClose={onClose} title={add.label === 'Add' ? 'Add close friends' : `${add.label} someone`} width={460}>
      <SearchBox value={text} onChange={setText} placeholder="Search by name or username" />
      <View style={{ minHeight: 240 }}>
        {!term ? <T tone="secondary" align="center" style={{ padding: 32 }}>Start typing to find someone.</T> : q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : !q.data ? <RowsSkeleton rows={3} /> : q.data.users.length === 0 ? <T tone="secondary" align="center" style={{ padding: 32 }}>No accounts match "{term}".</T> : q.data.users.map((u) => (
          <UserRow key={u.id} user={u} onPress={() => {}} right={have.has(u.id) ? <T size={13} tone="secondary">{add.done.split(' ')[0]}</T> : <Button size="sm" variant={add.ask ? 'secondary' : 'soft'} title={add.label} loading={busy === u.id} onPress={() => (add.ask ? setAsk(u) : void run(u))} />} />
        ))}
      </View>
    </Dialog>
  );
}
