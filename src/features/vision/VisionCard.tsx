import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Link } from 'expo-router';
import { VolumeX } from 'lucide-react-native';
import type { VisionVideo } from '@/api/types';
import { duration, plural, timeAgo } from '@/lib/format';
import { useTheme } from '@/theme';
import { Avatar, Skeleton, T, Tap, Username } from '@/ui';
import { Backdrop, Poster, fits } from '@/video/Backdrop';
import { VideoPlayer } from '@/video/VideoPlayer';
import { creator, visionTitle, watchedPart } from './data';

const WIDE = 16 / 9;
const layer = { position: 'absolute', inset: 0 } as const;
const ago = (iso: string) => { const t = timeAgo(iso); return t === 'now' ? 'just now' : /^\d+[mhd]$/.test(t) ? `${t} ago` : t; };
export const metaLine = (v: VisionVideo) => `${plural(v.viewsCount ?? 0, 'view')} · ${ago(v.createdAt)}`;

/** 16:9 thumbnail link with duration, watched bar and (optionally) a muted preview on hover. */
export function Thumb({ video, preview, eager, radius = 14 }: { video: VisionVideo; preview?: boolean; eager?: boolean; radius?: number }) {
  const { c } = useTheme();
  const [live, setLive] = useState(false); const [shown, setShown] = useState(false);
  const [ratio, setRatio] = useState(WIDE);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pb = video.playback; const part = watchedPart(video);
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; setLive(false); setShown(false); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const enter = (e: React.PointerEvent) => {
    if (!preview || !pb || pb.status !== 'ready' || e.pointerType !== 'mouse') return;
    if ((navigator as any).connection?.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer.current = setTimeout(() => setLive(true), 600);
  };
  return (
    <div onPointerEnter={enter} onPointerLeave={stop}>
      <Tap href={`/vision/${video.id}`} hover={false} onPress={stop} aria-label={`Watch ${visionTitle(video)} by ${creator(video)}${video.durationSeconds ? `, ${duration(video.durationSeconds)}` : ''}`} style={{ width: '100%', aspectRatio: WIDE, borderRadius: radius, overflow: 'hidden', backgroundColor: c.skeleton }}>
        <Poster uri={pb?.thumbnailUrl} alt="" frame={WIDE} eager={eager} onRatio={setRatio} />
        {live && pb ? (
          <div style={{ ...layer, opacity: shown ? 1 : 0, transition: 'opacity 200ms', overflow: 'hidden' }}>
            {fits(ratio, WIDE) ? null : <Backdrop uri={pb.thumbnailUrl} />}
            <div style={layer}><VideoPlayer hls={pb.hlsUrl} src={pb.cdnUrl} active muted loop fit={fits(ratio, WIDE) ? 'cover' : 'contain'} background="transparent" label="Preview" onPlaying={(p) => { if (p) setShown(true); }} onError={stop} /></div>
            <div style={{ position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 28, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><VolumeX size={15} color="#fff" /></div>
          </div>
        ) : null}
        {pb?.status && pb.status !== 'ready' ? <Badge left>Processing</Badge> : null}
        {video.durationSeconds && !shown ? <Badge>{duration(video.durationSeconds)}</Badge> : null}
        {part !== null ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.4)' }}><View style={{ width: `${part * 100}%`, height: 4, backgroundColor: c.primary }} /></View> : null}
      </Tap>
    </div>
  );
}
const Badge = ({ children, left }: { children: string; left?: boolean }) => (
  <View style={{ position: 'absolute', bottom: 10, ...(left ? { left: 8 } : { right: 8 }), backgroundColor: 'rgba(8,10,20,0.82)', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2 }}><T size={12} weight="semibold" color="#fff" style={{ fontVariant: ['tabular-nums'] }}>{children}</T></View>
);

export function VisionCard({ video, eager }: { video: VisionVideo; eager?: boolean }) {
  return (
    <View role="article" style={{ gap: 12, minWidth: 0 }}>
      <Thumb video={video} preview eager={eager} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Avatar user={video.author} size={38} link />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Link href={`/vision/${video.id}` as any}><T size={15.5} weight="semibold" numberOfLines={2} lh={21}>{visionTitle(video)}</T></Link>
          <Username user={video.author} size={13.5} />
          <T size={13} tone="secondary">{metaLine(video)}</T>
        </View>
      </View>
    </View>
  );
}
/** Thumbnail left, text right. Used for "Up next". */
export function VisionRow({ video }: { video: VisionVideo }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 168 }}><Thumb video={video} radius={12} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Link href={`/vision/${video.id}` as any}><T size={14.5} weight="semibold" numberOfLines={2} lh={20}>{visionTitle(video)}</T></Link>
        <Username user={video.author} size={13} />
        <T size={12.5} tone="secondary" numberOfLines={1}>{metaLine(video)}</T>
      </View>
    </View>
  );
}
export const CardSkeleton = () => (
  <View style={{ gap: 12 }}><Skeleton r={14} h={undefined as any} style={{ aspectRatio: WIDE }} /><View style={{ flexDirection: 'row', gap: 12 }}><Skeleton w={38} h={38} r={38} /><View style={{ flex: 1, gap: 8, paddingTop: 3 }}><Skeleton w="85%" h={15} /><Skeleton w="50%" h={12} /></View></View></View>
);
export const RowSkeleton = () => <View style={{ flexDirection: 'row', gap: 12 }}><Skeleton w={168} h={94} r={12} /><View style={{ flex: 1, gap: 8, paddingTop: 4 }}><Skeleton w="90%" /><Skeleton w="55%" h={12} /></View></View>;
