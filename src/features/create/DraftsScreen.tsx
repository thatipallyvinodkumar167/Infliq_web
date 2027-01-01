import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CalendarClock, FileClock, Ghost, Lock, Play, Trash2, Type } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Post } from '@/api/types';
import { useAuth } from '@/auth/store';
import { dateTime, timeAgo } from '@/lib/format';
import { useLayout, useTheme } from '@/theme';
import { Button, Card, Confirm, Empty, ErrorState, IconButton, Img, mediaThumb, Page, postHref, Skeleton, T, Tabs, toast } from '@/ui';
import { isKind } from './config';
import { publishSaved, removeSaved } from './session';

type Saved = Post & { updated_at?: string };
type Source = 'draft' | 'scheduled';
const NAME: Record<string, string> = { post: 'Post', short: 'Short', story: 'Story', vision: 'Vision', ghost_note: 'Ghost note', verified_voice: 'Verified voice' };

export default function DraftsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>(); const router = useRouter();
  const status = useAuth((s) => s.status); const authed = status === 'authed';
  const tab: 'drafts' | 'scheduled' = params.tab === 'scheduled' ? 'scheduled' : 'drafts';
  const drafts = useQuery({ queryKey: ['drafts'], queryFn: async () => (await api.posts.drafts()).drafts as Saved[], enabled: authed });
  const scheduled = useQuery({ queryKey: ['scheduled'], queryFn: async () => (await api.posts.scheduled()).posts as Saved[], enabled: authed });
  if (status === 'guest') return <Page title="Drafts and scheduled"><Empty icon={Lock} title="Log in to see your drafts" action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} /></Page>;
  const q = tab === 'drafts' ? drafts : scheduled; const n = (x?: Saved[]) => (x?.length ? ` (${x.length})` : '');
  return (
    <Page title="Drafts and scheduled" back>
      <Tabs value={tab} onChange={(t) => router.setParams({ tab: t })} tabs={[{ key: 'drafts', label: `Drafts${n(drafts.data)}` }, { key: 'scheduled', label: `Scheduled${n(scheduled.data)}` }]} />
      <View style={{ gap: 12, paddingTop: 16 }}>
        {q.isPending ? [0, 1, 2].map((i) => <Card key={i}><View style={{ flexDirection: 'row', gap: 14 }}><Skeleton w={84} h={84} r={14} /><View style={{ flex: 1, gap: 10 }}><Skeleton w="30%" h={12} /><Skeleton /><Skeleton w="60%" /></View></View></Card>)
          : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          : q.data.length ? q.data.map((p) => <SavedCard key={p.id} p={p} source={tab === 'drafts' ? 'draft' : 'scheduled'} />)
          : tab === 'drafts' ? <Empty icon={FileClock} title="No drafts" body="Save something you are working on and it will wait for you here." action={{ label: 'Create a post', onPress: () => router.push('/create/post' as any) }} />
          : <Empty icon={CalendarClock} title="Nothing scheduled" body="Pick a date and time when you create a post, and it will show up here." action={{ label: 'Create a post', onPress: () => router.push('/create/post' as any) }} />}
      </View>
    </Page>
  );
}

function SavedCard({ p, source }: { p: Saved; source: Source }) {
  const { c } = useTheme(); const { isMobile } = useLayout(); const router = useRouter();
  const [ask, setAsk] = useState<'delete' | 'publish' | null>(null);
  const key = source === 'draft' ? 'drafts' : 'scheduled'; const thumb = mediaThumb(p); const video = p.media?.[0]?.kind === 'video';
  const saved = timeAgo(p.updated_at ?? p.created_at);
  const late = source === 'scheduled' && !!p.scheduled_for && new Date(p.scheduled_for).getTime() < Date.now() - 120_000;
  const drop = () => queryClient.setQueryData<Saved[]>([key], (l) => l?.filter((x) => x.id !== p.id));
  const del = useMutation({ mutationFn: () => removeSaved(source, p.id), onSuccess: () => { drop(); setAsk(null); toast.success(source === 'draft' ? 'Draft deleted.' : 'Scheduled post deleted.'); }, onError: (e) => { setAsk(null); toast.error(errorMessage(e)); } });
  const pub = useMutation({
    mutationFn: () => publishSaved(p, source),
    onSuccess: (r) => { setAsk(null); if (r.cleaned) drop(); else toast.error('It was published, but the saved copy could not be removed. Delete it here.'); toast.success('Published.', r.type === 'story' ? undefined : { label: 'View', run: () => router.push(postHref(r) as any) }); },
    onError: (e) => { setAsk(null); toast.error(errorMessage(e)); },
  });
  const busy = del.isPending || pub.isPending; const text = p.title || p.caption; const noun = source === 'draft' ? 'draft' : 'scheduled post';
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <View style={{ width: 84, height: 84, borderRadius: 14, overflow: 'hidden', backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          {thumb ? <Img uri={thumb} alt={p.caption || NAME[p.type] || 'Draft'} style={{ width: 84, height: 84 }} /> : video ? <Play size={26} color={c.primaryText} /> : p.type === 'ghost_note' ? <Ghost size={26} color={c.primaryText} /> : <Type size={26} color={c.primaryText} />}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <T size={12.5} weight="semibold" tone="primary">{NAME[p.type] ?? 'Post'}{p.media?.length > 1 ? ` · ${p.media.length} files` : ''}</T>
          <T weight="medium" tone={text ? 'default' : 'secondary'} numberOfLines={2}>{text || 'No text yet'}</T>
          <T size={13} tone={late ? 'danger' : 'secondary'}>{source === 'draft' ? `Saved ${saved === 'now' ? 'just now' : /^\d+[mhd]$/.test(saved) ? `${saved} ago` : saved}` : late ? `Was due ${dateTime(p.scheduled_for)} and has not gone out. Publish it now or pick a new time.` : `Goes out ${dateTime(p.scheduled_for)}`}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, alignItems: 'center' }}>
        <Button title={source === 'draft' ? 'Publish' : 'Publish now'} size="sm" loading={pub.isPending} disabled={busy} onPress={() => setAsk('publish')} style={isMobile ? { flex: 1 } : undefined} />
        {isKind(p.type) ? <Button title="Edit" size="sm" variant="secondary" disabled={busy} onPress={() => router.push(`/create/${p.type}?${source}=${p.id}` as any)} style={isMobile ? { flex: 1 } : undefined} /> : null}
        {isMobile ? null : <View style={{ flex: 1 }} />}
        <IconButton label={`Delete ${noun}`} disabled={busy} onPress={() => setAsk('delete')} icon={<Trash2 size={18} color={c.danger} />} />
      </View>
      <Confirm open={ask === 'delete'} onClose={() => setAsk(null)} onConfirm={() => del.mutate()} loading={del.isPending} danger title={`Delete this ${noun}?`} body="This cannot be undone." action="Delete" />
      <Confirm open={ask === 'publish'} onClose={() => setAsk(null)} onConfirm={() => pub.mutate()} loading={pub.isPending} title="Publish now?" body={p.visibility === 'private' ? 'Only you will be able to see it.' : p.visibility === 'followers' ? 'Your followers will be able to see it.' : 'Everyone on INFLIQ will be able to see it.'} action="Publish" />
    </Card>
  );
}
