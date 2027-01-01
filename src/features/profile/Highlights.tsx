import React, { Suspense, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, ImageIcon } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Highlight, Profile } from '@/api/types';
import { useTheme } from '@/theme';
import { Button, Confirm, Img, mediaThumb, Skeleton, T, Tap, toast } from '@/ui';

const HighlightEditor = lazy(() => import('./HighlightEditor'));
const HighlightViewer = lazy(() => import('./HighlightViewer'));
export const highlightsKey = (userId: string) => ['highlights', userId];

export function Highlights({ user, isOwn }: { user: Profile; isOwn: boolean }) {
  const { c } = useTheme();
  const q = useQuery({ queryKey: highlightsKey(user.id), queryFn: async () => (await api.users.highlights(user.id)).highlights });
  const [viewing, setViewing] = useState<Highlight | null>(null);
  const [editing, setEditing] = useState<Highlight | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Highlight | null>(null);
  const [busy, setBusy] = useState(false);
  const items = (q.data ?? []).filter((h) => isOwn || !!h.stories?.length);

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.posts.deleteHighlight(deleting.id);
      queryClient.setQueryData<Highlight[]>(highlightsKey(user.id), (l) => l?.filter((h) => h.id !== deleting.id));
      toast.success('Highlight deleted'); setDeleting(null);
    } catch (e) { toast.error(errorMessage(e)); }
    setBusy(false);
  };
  const cell = { width: 84, alignItems: 'center', gap: 7, borderRadius: 14, paddingVertical: 4 } as const;
  const ring = { width: 72, height: 72, borderRadius: 72, borderWidth: 1.5, borderColor: c.border, padding: 3 } as const;

  if (q.isPending) return <View style={{ flexDirection: 'row', gap: 12, marginTop: 24 }}>{[0, 1, 2, 3].map((i) => <View key={i} style={cell}><Skeleton w={72} h={72} r={72} /><Skeleton w={48} h={10} /></View>)}</View>;
  // Highlights are an extra: visitors do not need an error panel for them.
  if (q.isError) return isOwn ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 22 }}><T size={14} tone="secondary">Highlights could not be loaded.</T><Button size="sm" variant="secondary" title="Try again" onPress={() => void q.refetch()} /></View> : null;
  if (!items.length && !isOwn) return null;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 22 }} contentContainerStyle={{ gap: 8 }}>
        {isOwn ? (
          <Tap onPress={() => setEditing('new')} aria-label="New highlight" style={cell}>
            <View style={[ring, { alignItems: 'center', justifyContent: 'center' }]}><Plus size={26} color={c.text} /></View><T size={12.5} weight="medium">New</T>
          </Tap>
        ) : null}
        {items.map((h) => {
          const cover = h.cover_url ?? h.coverUrl ?? (h.stories?.[0] ? mediaThumb(h.stories[0]) : null);
          return (
            <Tap key={h.id} onPress={() => (h.stories?.length ? setViewing(h) : setEditing(h))} aria-label={`Open highlight ${h.title}`} style={cell}>
              <View style={ring}>{cover ? <Img uri={cover} alt="" style={{ flex: 1, borderRadius: 72 }} /> : <View style={{ flex: 1, borderRadius: 72, backgroundColor: c.elevated, alignItems: 'center', justifyContent: 'center' }}><ImageIcon size={22} color={c.muted} /></View>}</View>
              <T size={12.5} weight="medium" numberOfLines={1} style={{ maxWidth: 80 }}>{h.title}</T>
            </Tap>
          );
        })}
      </ScrollView>
      <Suspense fallback={null}>
        {viewing ? <HighlightViewer highlight={viewing} user={user} onClose={() => setViewing(null)} actions={isOwn ? [
          { label: 'Edit highlight', icon: Pencil, onPress: () => { setEditing(viewing); setViewing(null); } },
          { label: 'Delete highlight', icon: Trash2, onPress: () => { setDeleting(viewing); setViewing(null); } },
        ] : []} /> : null}
        {editing ? <HighlightEditor userId={user.id} highlight={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
      </Suspense>
      <Confirm open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => void remove()} loading={busy} danger title={`Delete "${deleting?.title ?? ''}"?`} body="The highlight is removed from your profile. Its stories stay in your story archive." action="Delete highlight" />
    </>
  );
}
