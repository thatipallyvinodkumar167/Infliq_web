import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, History, Play } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient, useOffsetList } from '@/api/query';
import type { Highlight, Story } from '@/api/types';
import { dateTime } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, Dialog, Empty, Field, GridSkeleton, Img, mediaThumb, T, Tap, toast } from '@/ui';
import { ListStates } from './ProfileGrids';
import { highlightsKey } from './Highlights';

const MAX = 50;
/** Create or edit a highlight from the story archive. Pick order is play order; the first story is the cover. */
export default function HighlightEditor({ userId, highlight, onClose }: { userId: string; highlight: Highlight | null; onClose: () => void }) {
  const { c } = useTheme();
  const [title, setTitle] = useState(highlight?.title ?? '');
  const [picked, setPicked] = useState<string[]>(highlight?.stories?.map((s) => s.id) ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const archive = useOffsetList<Story>(['feed', 'story-archive'], async (p) => ({ items: (await api.posts.storyArchive(p)).stories }), { limit: 12 });
  const own = highlight?.stories ?? [];
  const stories = [...own, ...archive.items.filter((s) => !own.some((o) => o.id === s.id))];
  const toggle = (id: string) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length >= MAX ? (toast.error(`A highlight holds up to ${MAX} stories.`), l) : [...l, id]));

  const save = async () => {
    const name = title.trim();
    if (!name) return setError('Give this highlight a name.');
    setBusy(true);
    try {
      const cover = stories.find((s) => s.id === picked[0]);
      const coverUrl = (cover && mediaThumb(cover)) || undefined;
      if (highlight) await api.posts.updateHighlight(highlight.id, { title: name, storyIds: picked, coverUrl });
      else await api.posts.createHighlight({ title: name, storyIds: picked, coverUrl });
      await queryClient.invalidateQueries({ queryKey: highlightsKey(userId) });
      toast.success(highlight ? 'Highlight saved' : 'Highlight created'); onClose();
    } catch (e) { toast.error(errorMessage(e)); setBusy(false); }
  };
  return (
    <Dialog open onClose={onClose} title={highlight ? 'Edit highlight' : 'New highlight'} width={560}
      footer={<Button full title={highlight ? 'Save highlight' : 'Create highlight'} loading={busy} disabled={!picked.length} onPress={() => void save()} />}>
      <Field label="Name" value={title} onChangeText={(v) => { setTitle(v); setError(null); }} maxLength={80} placeholder="Travel" error={error} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={14} weight="semibold">Choose stories</T><T size={13.5} tone="secondary">{picked.length ? `${picked.length} selected` : 'First pick is the cover'}</T></View>
      <ListStates list={{ ...archive, items: stories }} skeleton={<GridSkeleton count={6} ratio={9 / 16} />} empty={<Empty icon={History} title="No archived stories yet" body="Your stories move here 24 hours after you share them. Then you can add them to a highlight." />}>
        <View style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 } as any}>
          {stories.map((s) => {
            const n = picked.indexOf(s.id); const on = n >= 0;
            return (
              <Tap key={s.id} role="checkbox" aria-checked={on} aria-label={`Story from ${dateTime(s.created_at)}`} hover={false} onPress={() => toggle(s.id)} style={{ aspectRatio: 9 / 16, borderRadius: 12, overflow: 'hidden', backgroundColor: c.elevated }}>
                <Img uri={mediaThumb(s)} alt="" style={StyleSheet.absoluteFill} />
                {s.media?.[0]?.kind === 'video' ? <View style={{ position: 'absolute', left: 8, top: 8 }}><Play size={15} color="#fff" fill="#fff" /></View> : null}
                {on ? <View style={[StyleSheet.absoluteFill, { borderWidth: 3, borderColor: c.primary, borderRadius: 12 }]} /> : null}
                <View style={{ position: 'absolute', right: 7, top: 7, width: 24, height: 24, borderRadius: 24, borderWidth: 1.5, borderColor: '#fff', backgroundColor: on ? c.primary : 'rgba(8,8,20,0.35)', alignItems: 'center', justifyContent: 'center' }}>{on ? picked.length > 1 ? <T size={12} weight="bold" color="#fff">{n + 1}</T> : <Check size={14} color="#fff" strokeWidth={3} /> : null}</View>
                <View style={{ position: 'absolute', left: 7, bottom: 7, backgroundColor: 'rgba(8,8,20,0.6)', borderRadius: 6, paddingHorizontal: 6 }}><T size={11.5} weight="medium" color="#fff">{new Date(s.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</T></View>
              </Tap>
            );
          })}
        </View>
      </ListStates>
    </Dialog>
  );
}
