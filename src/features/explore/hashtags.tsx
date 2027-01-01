import React from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Hashtag } from '@/api/types';
import { useGate } from '@/auth/store';
import { plural } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, T, Tap, toast } from '@/ui';

export const tagHref = (tag: string) => `/hashtag/${encodeURIComponent(tag.replace(/^#/, ''))}`;

function setFollowing(tag: string, on: boolean) {
  queryClient.setQueryData<{ hashtags: Hashtag[] }>(['hashtags', 'trending'], (d) => d && { ...d, hashtags: d.hashtags.map((h) => (h.tag === tag ? { ...h, isFollowing: on } : h)) });
  queryClient.setQueryData<any>(['feed', 'hashtag', tag], (d: any) => d && { ...d, pages: d.pages.map((p: any) => ({ ...p, isFollowing: on })) });
}
export function HashtagFollow({ tag, on, size = 'sm' }: { tag: string; on: boolean; size?: 'sm' | 'md' }) {
  const gate = useGate();
  const m = useMutation({
    mutationFn: (next: boolean) => (next ? api.hashtags.follow(tag) : api.hashtags.unfollow(tag)),
    onMutate: (next) => setFollowing(tag, next),
    onError: (e, next) => { setFollowing(tag, !next); toast.error(errorMessage(e)); },
  });
  return <Button size={size} title={on ? 'Following' : 'Follow'} variant={on ? 'secondary' : 'primary'} disabled={m.isPending} onPress={() => gate(`follow #${tag}`, () => m.mutate(!on))} />;
}

export function HashtagRow({ h, rank, last }: { h: Hashtag; rank?: number; last?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: last ? 0 : 1, borderColor: c.hairline }}>
      <Tap href={tagHref(h.tag)} aria-label={`Open #${h.tag}`} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 6, borderRadius: 14 }}>
        {rank ? <T size={14} weight="semibold" tone="secondary" align="center" style={{ width: 22 }}>{rank}</T> : null}
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><T size={20} weight="bold" tone="primary">#</T></View>
        <View style={{ flex: 1, minWidth: 0 }}><T weight="semibold" numberOfLines={1}>#{h.tag}</T><T size={13} tone="secondary">{plural(h.postsCount, 'post')}</T></View>
      </Tap>
      <HashtagFollow tag={h.tag} on={h.isFollowing} />
    </View>
  );
}
