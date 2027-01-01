import React from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '@/api/endpoints';
import { dateTime } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, Dialog, ErrorState, Img, mediaThumb, postHref, Skeleton, T } from '@/ui';
import { TYPE_LABEL } from './lib';
import { rowTitle, type TopRow } from './TopPostsChart';

const nf = new Intl.NumberFormat();
export default function PostInsights({ row, onClose }: { row: TopRow; onClose: () => void }) {
  const { c } = useTheme(); const router = useRouter();
  const q = useQuery({ queryKey: ['analytics', 'post', row.id], queryFn: async () => (await api.analytics.post(row.id)).analytics });
  const post = row.post; const thumb = post && mediaThumb(post);
  const figure = (label: string, v?: number) => (
    <View style={{ flex: 1, backgroundColor: c.subtle, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, padding: 16 }}>
      <T size={13.5} tone="secondary">{label}</T>{v === undefined ? <Skeleton w={56} h={26} style={{ marginTop: 8 }} /> : <T size={26} weight="semibold" style={{ marginTop: 4 }}>{nf.format(v)}</T>}
    </View>
  );
  return (
    <Dialog open onClose={onClose} title={`${TYPE_LABEL[row.type] ?? 'Post'} insights`} width={440}>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        {thumb ? <Img uri={thumb} alt={rowTitle(row)} style={{ width: 72, height: 72, borderRadius: 14 }} /> : null}
        <View style={{ flex: 1, minWidth: 0 }}><T weight="semibold" numberOfLines={2}>{rowTitle(row)}</T><T size={13.5} tone="secondary">Shared {dateTime(row.createdAt)}</T></View>
      </View>
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <View style={{ flexDirection: 'row', gap: 10 }}>{figure('Views', q.data?.viewsCount)}{figure('Unique viewers', q.data?.uniqueViewers)}</View>}
      <T size={13} tone="secondary">Views can include repeat and signed-out views. Unique viewers counts each signed-in account once.</T>
      {post && post.type !== 'story' ? <Button full variant="secondary" title="Open post" onPress={() => { onClose(); router.push(postHref(post) as any); }} /> : null}
    </Dialog>
  );
}
