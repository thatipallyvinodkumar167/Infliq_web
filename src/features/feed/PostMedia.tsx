import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, ChevronRight, Ghost, Music2, Play, Quote, Volume2, VolumeX } from 'lucide-react-native';
import type { Media, Post } from '@/api/types';
import { duration } from '@/lib/format';
import { usePageVisible } from '@/lib/usePageVisible';
import { gradients, useTheme } from '@/theme';
import { FingerHeartIcon, IconButton, T } from '@/ui';
import { useInView } from '@/video/useInView';
import { useSound, VideoPlayer } from '@/video/VideoPlayer';
import { clampRatio, isGhost, MIN_RATIO, ratioOf, reducedMotion, rememberRatio, stillOf, useAutoplay, usePlaySlot } from './lib';
import { Motion } from './motion';
import { RichText } from './RichText';

const glass = 'rgba(12,12,24,0.55)';

function Still({ m, alt, fit, eager, onSize }: { m: Media; alt: string; fit: 'cover' | 'contain'; eager?: boolean; onSize?: () => void }) {
  const [on, setOn] = useState(false); const [bad, setBad] = useState(false); const { c } = useTheme();
  const src = stillOf(m);
  if (bad || !src) return <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: c.elevated }]}><T size={14} tone="secondary">This photo could not be loaded.</T></View>;
  // A plain <img>: the kit image does not report natural size, which the frame needs.
  return (
    <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} onError={() => setBad(true)}
      ref={(n) => { if (n?.complete && n.naturalWidth && !on) { rememberRatio(m.id, n.naturalWidth, n.naturalHeight); setOn(true); onSize?.(); } }}
      onLoad={(e) => { rememberRatio(m.id, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight); setOn(true); onSize?.(); }}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: fit, opacity: on ? 1 : 0, transition: 'opacity 180ms' }} />
  );
}
const Backdrop = ({ src }: { src: string | null }) => (src ? <img src={src} alt="" aria-hidden loading="lazy" draggable={false} style={{ position: 'absolute', inset: '-12%', width: '124%', height: '124%', objectFit: 'cover', filter: 'blur(28px) brightness(.72)' }} /> : null);

function Clip({ m, alt, post, visible, fit, onLike }: { m: Media; alt: string; post: Post; visible: boolean; fit: 'cover' | 'contain'; onLike: () => void }) {
  const uid = useId(); const { ref, inView, near } = useInView(0.6);
  const { muted, toggle } = useSound();
  const autoplay = useAutoplay(); const [choice, setChoice] = useState<boolean | null>(null); const paused = choice ?? !autoplay;
  const [error, setError] = useState(false); const [left, setLeft] = useState<number | null>(post.duration_seconds);
  const shown = usePageVisible();
  const playing = usePlaySlot(uid, inView && visible && shown && !paused && !error);
  const tap = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (tap.current) clearTimeout(tap.current); }, []);
  const click = () => {
    if (tap.current) { clearTimeout(tap.current); tap.current = null; onLike(); return; }
    tap.current = setTimeout(() => { tap.current = null; setChoice(!paused); }, 230);
  };
  return (
    <View ref={ref} style={StyleSheet.absoluteFill}>
      <div role="button" tabIndex={0} aria-label={paused ? 'Play video' : 'Pause video'} onClick={click} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setChoice(!paused); } }} style={{ position: 'absolute', inset: 0, cursor: 'pointer' }}>
        {error ? <Still m={{ ...m, kind: 'video' }} alt={alt} fit={fit} /> : <VideoPlayer hls={m.hls_url} src={m.cdn_url} poster={m.thumbnail_url} active={playing} preload={near && visible} loop fit={fit} label={alt} onError={() => setError(true)}
          onTime={(t, d) => { if (d && Number.isFinite(d)) { const l = Math.ceil(d - t); setLeft((x) => (x === l ? x : l)); } }} />}
      </div>
      {error ? <View style={{ position: 'absolute', left: 12, bottom: 12, backgroundColor: glass, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 }}><T size={13} color="#fff">{m.status === 'processing' || m.status === 'pending' ? 'This video is still processing.' : 'This video could not be played.'}</T></View> : (<>
        {paused ? <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }]}><View style={{ width: 66, height: 66, borderRadius: 66, backgroundColor: glass, alignItems: 'center', justifyContent: 'center', paddingLeft: 4 }}><Play size={28} color="#fff" fill="#fff" /></View></View> : null}
        {left ? <View style={{ position: 'absolute', top: 12, right: 12, backgroundColor: glass, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, pointerEvents: 'none' }}><T size={12} weight="medium" color="#fff" style={{ fontVariant: ['tabular-nums'] }}>{duration(left)}</T></View> : null}
        <View style={{ position: 'absolute', right: 10, bottom: 10 }}><IconButton size={36} bg={glass} label={muted ? 'Turn sound on' : 'Turn sound off'} onPress={toggle} icon={muted ? <VolumeX size={17} color="#fff" /> : <Volume2 size={17} color="#fff" />} /></View>
      </>)}
    </View>
  );
}

/** Text-first posts: the words are the artwork. */
function TextPanel({ post, fill, rounded }: { post: Post; fill?: boolean; rounded: number }) {
  const ghost = isGhost(post); const text = post.caption || post.title || ''; const short = text.length < 90;
  const track = post.audio_track?.title;
  if (!text && !track) return null;
  return (
    <LinearGradient colors={ghost ? ['#0D0B1E', '#2A1A5E'] : gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ borderRadius: rounded, minHeight: fill ? undefined : short ? 260 : 300, paddingVertical: 44, paddingHorizontal: 30, justifyContent: 'center', overflow: 'hidden' }, fill && { flex: 1 }]}>
      <View style={{ position: 'absolute', right: -26, bottom: -30, opacity: 0.1, pointerEvents: 'none' }}>{ghost ? <Ghost size={210} color="#fff" strokeWidth={1.2} /> : <Quote size={190} color="#fff" strokeWidth={1.2} />}</View>
      {text ? <RichText text={text} color="#fff" accent="#EAFF00" weight="semibold" size={text.length < 40 ? 30 : short ? 25 : text.length < 220 ? 20 : 17} lh={text.length < 40 ? 38 : short ? 33 : text.length < 220 ? 29 : 26} clamp={fill ? undefined : 420} />
        : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}><Music2 size={25} color="#fff" /></View><View style={{ flex: 1 }}><T size={19} weight="bold" color="#fff" numberOfLines={2}>{track}</T>{post.audio_track?.artist ? <T size={14} color="#D8D2F5">{post.audio_track.artist}</T> : null}</View></View>}
    </LinearGradient>
  );
}

export const captionInMedia = (p: Post) => !p.media?.length && !!(p.caption || p.title);

/** Carousel, video or text panel. `fill` stretches to the parent (post dialog); otherwise the frame keeps a stable 4:5 to 1.91:1 shape. */
export function PostMedia({ post, fill, rounded = 16, eager, onLike }: { post: Post; fill?: boolean; rounded?: number; eager?: boolean; onLike: () => void }) {
  const { c } = useTheme(); const media = post.media ?? []; const first = media[0];
  const frame = useRef<HTMLDivElement>(null); const track = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState<number | undefined>(() => ratioOf(first?.id));
  const [idx, setIdx] = useState(0); const [burst, setBurst] = useState(0); const [, setMeasured] = useState(0);
  // Adopt the natural shape only while off screen. A frame the reader can already see keeps its size.
  const sized = useCallback(() => {
    const r = ratioOf(first?.id); const b = frame.current?.getBoundingClientRect();
    if (r && b && (b.top > window.innerHeight || b.bottom < 0)) setRatio(r);
    // Shapes live outside React: render again so cover/contain matches what was just measured.
    setMeasured((n) => n + 1);
  }, [first?.id]);
  const like = () => { onLike(); setBurst((b) => b + 1); };
  if (!media.length) return <TextPanel post={post} fill={fill} rounded={rounded} />;
  const go = (n: number) => { const t = track.current; if (t) t.scrollTo({ left: n * t.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' }); };
  const alt = post.caption || post.title || `Post by ${isGhost(post) ? 'Ghost Note' : post.author!.username}`;
  const shape = ratio ? clampRatio(ratio) : MIN_RATIO;
  const n = media.length;
  return (
    <div ref={frame} style={{ position: 'relative', width: '100%', overflow: 'hidden', borderRadius: rounded, background: fill ? '#07080F' : c.elevated, userSelect: 'none', ...(fill ? { height: '100%' } : { aspectRatio: String(shape) }) }}>
      <Motion />
      <div ref={track} className="iq-snap" style={{ height: '100%', width: '100%' }} onScroll={(e) => { const t = e.currentTarget; const i = Math.round(t.scrollLeft / Math.max(1, t.clientWidth)); setIdx((x) => (x === i ? x : i)); }}
        role={n > 1 ? 'group' : undefined} aria-roledescription={n > 1 ? 'carousel' : undefined}>
        {media.map((m, i) => {
          const own = ratioOf(m.id);
          const fit = fill ? 'contain' : i === 0 ? (ratio || !own ? 'cover' : Math.abs(clampRatio(own) - shape) < 0.12 ? 'cover' : 'contain') : own && Math.abs(clampRatio(own) - shape) < 0.25 ? 'cover' : 'contain';
          return (
            <div key={m.id} onDoubleClick={m.kind === 'video' ? undefined : like} style={{ position: 'relative', height: '100%', overflow: 'hidden' }} aria-label={n > 1 ? `${i + 1} of ${n}` : undefined}>
              {fit === 'contain' && !fill && Math.abs(i - idx) < 2 ? <Backdrop src={stillOf(m)} /> : null}
              {m.kind === 'video' ? <Clip m={m} alt={alt} post={post} visible={i === idx} fit={fit} onLike={like} /> : <Still m={m} alt={n > 1 ? `${alt} (${i + 1} of ${n})` : alt} fit={fit} eager={eager && i === 0} onSize={sized} />}
            </div>
          );
        })}
      </div>
      {n > 1 ? (<>
        {idx > 0 ? <View style={{ position: 'absolute', left: 10, top: '50%', marginTop: -17 }}><IconButton size={34} bg="rgba(255,255,255,0.9)" label="Previous" onPress={() => go(idx - 1)} icon={<ChevronLeft size={19} color="#101828" />} /></View> : null}
        {idx < n - 1 ? <View style={{ position: 'absolute', right: 10, top: '50%', marginTop: -17 }}><IconButton size={34} bg="rgba(255,255,255,0.9)" label="Next" onPress={() => go(idx + 1)} icon={<ChevronRight size={19} color="#101828" />} /></View> : null}
        <View style={{ position: 'absolute', top: 12, left: 12, backgroundColor: glass, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, pointerEvents: 'none' }}><T size={12} weight="medium" color="#fff">{idx + 1}/{n}</T></View>
        <View style={{ position: 'absolute', bottom: 12, left: 60, right: 60, flexDirection: 'row', justifyContent: 'center', gap: 5, pointerEvents: 'none' }}>
          {media.map((m, i) => <View key={m.id} style={{ width: i === idx ? 16 : 6, height: 6, borderRadius: 6, backgroundColor: i === idx ? '#fff' : 'rgba(255,255,255,0.55)', transitionProperty: 'width', transitionDuration: '160ms' } as any} />)}
        </View>
      </>) : null}
      {burst ? <div key={burst} aria-hidden onAnimationEnd={() => setBurst(0)} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', animation: 'iq-burst 900ms ease-out forwards', filter: 'drop-shadow(0 6px 22px rgba(95,3,255,.55))' }}><FingerHeartIcon size={104} color="#fff" /></div> : null}
    </div>
  );
}
