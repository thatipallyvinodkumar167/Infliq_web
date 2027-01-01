import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Copy, Eye, MessageCircle, Play } from 'lucide-react-native';
import type { Post } from '@/api/types';
import { compact, duration } from '@/lib/format';
import { gradients, useLayout, useTheme } from '@/theme';
import { FingerHeartIcon, Img, mediaThumb, postHref, Skeleton, T, Tap } from '@/ui';

const tall = (p: Post) => p.type === 'short' || p.type === 'story';
/** Instagram-style explore grid: square tiles, tall clips and one large photo in every group. Dense flow closes the gaps. */
export function Mosaic({ posts }: { posts: Post[] }) {
  const { width: vw, isMobile } = useLayout(); const [w, setW] = useState(Math.min(vw, 1000) - (isMobile ? 0 : 48));
  const cols = isMobile ? 3 : 4; const gap = isMobile ? 2 : 6; const cell = (w - gap * (cols - 1)) / cols;
  let since = 4;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: `${cell}px`, gridAutoFlow: 'dense', gap } as any}>
      {posts.map((p) => {
        const big = !tall(p) && since >= 8 && !!mediaThumb(p) && p.type !== 'vision'; since = big ? 0 : since + 1;
        return <Tile key={p.id} post={p} rows={big || tall(p) ? 2 : 1} cols={big || p.type === 'vision' ? 2 : 1} round={isMobile ? 0 : 14} />;
      })}
    </View>
  );
}
function Tile({ post: p, rows, cols, round }: { post: Post; rows: number; cols: number; round: number }) {
  const { c } = useTheme(); const thumb = mediaThumb(p); const m = p.media?.[0]; const video = m?.kind === 'video'; const views = p.type === 'short' || p.type === 'vision';
  return (
    <Tap href={postHref(p)} hover={false} aria-label={p.caption ? `Open post: ${p.caption.slice(0, 80)}` : 'Open post'} style={{ gridRow: `span ${rows}`, gridColumn: `span ${cols}`, borderRadius: round, overflow: 'hidden', backgroundColor: c.elevated } as any}>
      {(s) => (<>
        {thumb ? <Img uri={thumb} alt={p.caption || 'Post'} style={[StyleSheet.absoluteFill, { transform: [{ scale: s.hovered ? 1.04 : 1 }], transitionProperty: 'transform', transitionDuration: '320ms' }]} />
          : <LinearGradient colors={gradients.brand} style={[StyleSheet.absoluteFill, { padding: 14, justifyContent: 'center' }]}><T size={14} weight="medium" color="#fff" numberOfLines={6} align="center">{p.title || p.caption}</T></LinearGradient>}
        {video ? <View style={{ position: 'absolute', top: 9, right: 9 }}><Play size={18} color="#fff" fill="#fff" /></View> : (p.media?.length ?? 0) > 1 ? <View style={{ position: 'absolute', top: 9, right: 9 }}><Copy size={17} color="#fff" /></View> : null}
        {p.type === 'vision' && p.duration_seconds ? <View style={{ position: 'absolute', right: 8, bottom: 8, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1, backgroundColor: 'rgba(8,8,20,0.75)' }}><T size={12} weight="semibold" color="#fff">{duration(p.duration_seconds)}</T></View> : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,8,20,0.5)', opacity: s.hovered || s.focused ? 1 : 0, transitionProperty: 'opacity', transitionDuration: '160ms', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 10 } as any]}>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            {views ? <Stat icon={<Eye size={18} color="#fff" />} n={p.views_count} /> : p.hideLikeCount ? null : <Stat icon={<FingerHeartIcon size={18} color="#fff" />} n={p.likesCount} />}
            <Stat icon={<MessageCircle size={18} color="#fff" />} n={p.commentsCount} />
          </View>
          {p.author ? <T size={12.5} color="#fff" numberOfLines={1}>@{p.author.username}</T> : null}
        </View>
      </>)}
    </Tap>
  );
}
const Stat = ({ icon, n }: { icon: React.ReactNode; n?: number | string }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{icon}<T weight="bold" color="#fff">{compact(n)}</T></View>;

export function MosaicSkeleton() {
  const { isMobile } = useLayout(); const cols = isMobile ? 3 : 4;
  return <View aria-busy style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoFlow: 'dense', gap: isMobile ? 2 : 6 } as any}>{Array.from({ length: isMobile ? 12 : 16 }, (_, i) => <Skeleton key={i} r={isMobile ? 0 : 14} h={undefined as any} style={(i % 5 === 1 ? { gridRow: 'span 2', height: '100%' } : { aspectRatio: 1 }) as any} />)}</View>;
}
