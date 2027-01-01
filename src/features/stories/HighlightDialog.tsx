import React, { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Plus } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Highlight, Story } from '@/api/types';
import { useAuth } from '@/auth/store';
import { useTheme } from '@/theme';
import { Button, Dialog, ErrorState, Field, Img, mediaThumb, Spinner, T, Tap, toast } from '@/ui';

const idsOf = (h: Highlight) => h.story_ids ?? h.stories?.map((s) => s.id);
export default function HighlightDialog({ story, open, onClose }: { story: Story; open: boolean; onClose: () => void }) {
  const { c } = useTheme(); const me = useAuth((s) => s.me); const [title, setTitle] = useState('');
  const q = useQuery({ queryKey: ['highlights', me?.id], queryFn: async () => (await api.users.highlights(me!.id)).highlights, enabled: open && !!me });
  const m = useMutation({
    mutationFn: (h: Highlight | null) => {
      if (h) return api.posts.updateHighlight(h.id, { storyIds: [...(idsOf(h) ?? []), story.id] });
      const cover = mediaThumb(story);
      return api.posts.createHighlight({ title: title.trim(), storyIds: [story.id], ...(cover ? { coverUrl: cover } : {}) });
    },
    onSuccess: (_r, h) => { void queryClient.invalidateQueries({ queryKey: ['highlights'] }); toast.success(`Added to ${h ? h.title : title.trim()}`); setTitle(''); onClose(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open={open} onClose={onClose} title="Add to highlight" width={420}>
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => { void q.refetch(); }} /> : q.data.map((h) => {
        const ids = idsOf(h); const has = !!ids?.includes(story.id);
        return (
          <Tap key={h.id} disabled={!ids || has || m.isPending} aria-label={has ? `${h.title}, already added` : `Add to ${h.title}`} onPress={() => m.mutate(h)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 6, marginHorizontal: -6, borderRadius: 14 }}>
            <Img uri={h.cover_url ?? h.coverUrl ?? (h.stories?.[0] ? mediaThumb(h.stories[0]) : null)} alt="" style={{ width: 46, height: 46, borderRadius: 14 }} />
            <T weight="medium" style={{ flex: 1 }} numberOfLines={1}>{h.title}</T>{has ? <Check size={19} color={c.success} /> : <Plus size={19} color={c.text2} />}
          </Tap>
        );
      })}
      <Field label="New highlight" value={title} onChangeText={setTitle} maxLength={80} placeholder="Name, for example Travel" onSubmitEditing={() => { if (title.trim()) m.mutate(null); }} />
      <Button title="Create highlight" full disabled={!title.trim()} loading={m.isPending} onPress={() => m.mutate(null)} />
    </Dialog>
  );
}
