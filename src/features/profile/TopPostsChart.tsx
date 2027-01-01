import React, { useState } from 'react';
import { View } from 'react-native';
import { ImageOff } from 'lucide-react-native';
import type { Post } from '@/api/types';
import { useLayout, useTheme } from '@/theme';
import { Card, Chip, Img, mediaThumb, Skeleton, T, Tap } from '@/ui';
import { TYPE_LABEL } from './lib';

export type TopRow = { id: string; type: string; views: number; createdAt: string; post?: Post; loading: boolean };
const nf = new Intl.NumberFormat();
export const rowTitle = (r: TopRow) => r.post?.title || r.post?.caption || `${TYPE_LABEL[r.type] ?? 'Post'} from ${day(r.createdAt)}`;
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Ranked bars: one series, one hue, every value labelled at the bar end, so no axis or legend is needed. */
export function TopPostsChart({ rows, onOpen }: { rows: TopRow[]; onOpen: (r: TopRow) => void }) {
  const { c, isDark } = useTheme(); const { isMobile } = useLayout();
  const [table, setTable] = useState(false); const [hot, setHot] = useState<string | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.views));
  const mark = isDark ? c.primaryPressed : c.primary; // validated against the card surface in each mode
  const num = { fontVariant: ['tabular-nums'] } as any;
  return (
    <Card pad={isMobile ? 14 : 20}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <T size={14} tone="secondary" style={{ flex: 1 }}>Views per post. Select one for details.</T>
        <Chip label="Chart" active={!table} onPress={() => setTable(false)} /><Chip label="Table" active={table} onPress={() => setTable(true)} />
      </View>
      {table ? (
        <View role="table" aria-label="Most viewed posts">
          <View role="row" style={{ flexDirection: 'row', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.hairline }}>
            {['Post', 'Type', 'Shared', 'Views'].map((h, i) => (isMobile && i === 1 ? null : <T key={h} role="columnheader" size={13} weight="semibold" tone="secondary" align={i === 3 ? 'right' : 'left'} style={i === 0 ? { flex: 1 } : { width: i === 2 ? 96 : 56 }}>{h}</T>))}
          </View>
          {rows.map((r) => (
            <View key={r.id} role="row" style={{ flexDirection: 'row', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderColor: c.hairline }}>
              <T role="cell" size={14} numberOfLines={1} style={{ flex: 1 }}>{rowTitle(r)}</T>{isMobile ? null : <T role="cell" size={14} tone="secondary" style={{ width: 56 }}>{TYPE_LABEL[r.type] ?? r.type}</T>}
              <T role="cell" size={14} tone="secondary" style={{ width: 96 }}>{day(r.createdAt)}</T><T role="cell" size={14} weight="semibold" align="right" style={[{ width: 56 }, num]}>{nf.format(r.views)}</T>
            </View>
          ))}
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          {rows.map((r) => {
            const thumb = r.post && mediaThumb(r.post); const title = rowTitle(r); const on = hot === r.id;
            return (
              <View key={r.id} style={{ zIndex: on ? 5 : 0 }}>
                <Tap onPress={() => onOpen(r)} onHoverIn={() => setHot(r.id)} onHoverOut={() => setHot((h) => (h === r.id ? null : h))} onFocus={() => setHot(r.id)} onBlur={() => setHot((h) => (h === r.id ? null : h))}
                  aria-label={`${title}. ${TYPE_LABEL[r.type] ?? 'Post'}, ${nf.format(r.views)} views. Open details`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 14 }}>
                  {r.loading ? <Skeleton w={48} h={48} r={10} /> : thumb ? <Img uri={thumb} alt="" style={{ width: 48, height: 48, borderRadius: 10 }} /> : <View style={{ width: 48, height: 48, borderRadius: 10, backgroundColor: c.elevated, alignItems: 'center', justifyContent: 'center' }}><ImageOff size={18} color={c.muted} /></View>}
                  <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                    <T size={13.5} weight="medium" numberOfLines={1}>{title}</T>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 60 }}>
                      <View style={{ width: `${(r.views / max) * 100}%`, minWidth: r.views ? 3 : 0, height: 14, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: mark, opacity: hot && !on ? 0.55 : 1, transitionProperty: 'opacity', transitionDuration: '140ms' } as any} />
                      <T size={13} weight="semibold" style={[{ marginRight: -60 }, num]}>{nf.format(r.views)}</T>
                    </View>
                  </View>
                </Tap>
                {on && !isMobile ? (
                  <View pointerEvents="none" role="tooltip" style={{ position: 'absolute', right: 8, bottom: '100%' as any, marginBottom: -14, backgroundColor: c.elevated, borderRadius: 12, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14, paddingVertical: 9, boxShadow: `0 8px 24px ${c.shadow}` } as any}>
                    <T size={15} weight="bold">{nf.format(r.views)} {r.views === 1 ? 'view' : 'views'}</T><T size={12.5} tone="secondary">{TYPE_LABEL[r.type] ?? r.type} · {day(r.createdAt)}</T>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}
