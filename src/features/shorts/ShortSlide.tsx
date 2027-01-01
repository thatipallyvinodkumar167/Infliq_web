import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Bookmark, MoreVertical, Music2, Play, Volume2, VolumeX } from 'lucide-react-native';
import { usePostActions } from '@/api/usePostActions';
import type { Post } from '@/api/types';
import { compact, duration } from '@/lib/format';
import { useTheme } from '@/theme';
import { Avatar, Button, CommentIcon, FingerHeartIcon, RepostIcon, ReshareIcon, T, Tap, Username, mediaThumb } from '@/ui';
import { FollowButton } from '@/ui/FollowButton';
import { Backdrop, Poster, fits } from '@/video/Backdrop';
import { RichText, withTags } from '@/video/RichText';
import { useVideoKeys } from '@/video/keys';
import { useDelayed } from '@/video/useDelayed';
import { useRecordView } from '@/video/useRecordView';
import { VideoPlayer, useSound, type VideoHandle } from '@/video/VideoPlayer';

const TAB_BAR = 'calc(58px + env(safe-area-inset-bottom))';
const layer = { position: 'absolute', inset: 0 } as const;
type Burst = { id: number; x: number; y: number };

type Props = {
  post: Post; active: boolean; near: boolean; eager?: boolean; stage: { w: number; h: number }; mobile: boolean; commentsOpen: boolean;
  onComments: () => void; onMore: () => void; onNext: () => void;
  /** This short has been playing smoothly for a moment, so the next one may start loading. */
  onSettled: (id: string) => void;
};

export const ShortSlide = memo(function ShortSlide({ post, active, near, eager, stage, mobile, commentsOpen, onComments, onMore, onNext, onSettled }: Props) {
  const { c } = useTheme();
  const act = usePostActions();
  const { muted, toggle } = useSound();
  const player = useRef<VideoHandle>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [ratio, setRatio] = useState<number | null>(null);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [flash, setFlash] = useState<{ id: number; kind: 'play' | 'sound' } | null>(null);

  const media = post.media?.find((m) => m.kind === 'video');
  const thumb = mediaThumb(post);
  const usable = !!media && media.status !== 'failed' && !!(media.hls_url || media.cdn_url);
  const frame = stage.w / Math.max(1, stage.h);
  const cover = ratio === null || fits(ratio, frame);
  const spinner = useDelayed(active && buffering && usable && !failed, 350);
  const paused = useDelayed(active && !playing && !buffering && !failed, 250);
  useRecordView(post.id, active && playing);
  useEffect(() => {
    if (!active || !playing || buffering) return;
    const net = (navigator as any).connection;
    if (net?.saveData) return;
    // A fast line gets the next short ready sooner; a slow one keeps the line for the short on screen.
    const t = setTimeout(() => onSettled(post.id), net?.downlink >= 5 ? 400 : 1500);
    return () => clearTimeout(t);
  }, [active, playing, buffering, post.id, onSettled]);

  const togglePlay = useCallback(() => {
    const v = player.current?.el;
    if (!v) return;
    if (v.paused) { player.current!.play(); setFlash({ id: Date.now(), kind: 'play' }); } else v.pause();
  }, []);
  const toggleSound = () => { toggle(); setFlash({ id: Date.now(), kind: 'sound' }); };
  const like = () => act.toggleLike(post);

  useEffect(() => { if (!active) player.current?.seek(0); }, [active]);
  // The player is gone once the slide is far away, so the poster has to come back.
  useEffect(() => { if (!near) { setStarted(false); setPlaying(false); setBuffering(true); } }, [near]);

  // Pause in background tabs, and resume only what this paused.
  useEffect(() => {
    if (!active) return;
    let resume = false;
    const on = () => {
      const v = player.current?.el;
      if (!v) return;
      if (document.hidden) { resume = !v.paused; v.pause(); } else if (resume) { resume = false; player.current?.play(); }
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [active]);

  useVideoKeys((k) => {
    if (!active) return false;
    if (k === ' ') { togglePlay(); return true; }
    if (k === 'm') { toggleSound(); return true; }
    if (k === 'l') { like(); return true; }
    return false;
  });

  // One tap pauses, two like. The short wait tells them apart.
  const tap = useRef<{ t: ReturnType<typeof setTimeout> | null; at: number }>({ t: null, at: 0 });
  useEffect(() => () => { if (tap.current.t) clearTimeout(tap.current.t); }, []);
  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect(); const x = e.clientX - box.left; const y = e.clientY - box.top;
    const now = Date.now(); const double = now - tap.current.at < 280;
    tap.current.at = now;
    if (tap.current.t) { clearTimeout(tap.current.t); tap.current.t = null; }
    if (double) {
      setBursts((b) => [...b.slice(-5), { id: now, x, y }]);
      if (!post.isLiked) like();
    } else tap.current.t = setTimeout(togglePlay, 240);
  };

  const iconColor = mobile ? '#fff' : c.text;
  const rail = (
    <Rail mobile={mobile}>
      <Action mobile={mobile} label={post.isLiked ? 'Unlike' : 'Like'} pressed={!!post.isLiked} count={post.hideLikeCount ? null : post.likesCount} onPress={like} icon={<FingerHeartIcon size={27} color={post.isLiked ? c.like : iconColor} />} />
      <Action mobile={mobile} label="Comments" pressed={commentsOpen} count={post.commentsDisabled ? null : post.commentsCount} onPress={onComments} icon={<CommentIcon size={27} color={commentsOpen && !mobile ? c.primaryText : iconColor} />} />
      <Action mobile={mobile} label={post.isReposted ? 'Undo repost' : 'Repost'} pressed={!!post.isReposted} count={post.repostsCount} onPress={() => act.toggleRepost(post)} icon={<RepostIcon size={29} color={post.isReposted ? c.success : iconColor} />} />
      <Action mobile={mobile} label="Share" count={post.hideShareCount ? null : post.sharesCount} onPress={() => void act.share(post, `/shorts?id=${post.id}`)} icon={<ReshareIcon size={27} color={iconColor} />} />
      <Action mobile={mobile} label={post.isSaved ? 'Remove from saved' : 'Save'} pressed={!!post.isSaved} onPress={() => act.toggleSave(post)} icon={<Bookmark size={25} color={iconColor} fill={post.isSaved ? iconColor : 'none'} strokeWidth={1.9} />} />
      <Action mobile={mobile} label="More options" onPress={onMore} icon={<MoreVertical size={24} color={iconColor} />} />
    </Rail>
  );

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', height: mobile ? '100%' : stage.h, width: mobile ? '100%' : undefined }}>
      <div style={{ position: 'relative', width: mobile ? '100%' : stage.w, height: '100%', overflow: 'hidden', borderRadius: mobile ? 0 : 20, background: '#05060C', isolation: 'isolate' }}>
        {ratio !== null && !cover ? <Backdrop uri={thumb} /> : null}
        <div style={{ ...layer, opacity: started && !cover ? 0 : 1 }}><Poster uri={thumb} alt={post.caption || `Short by ${post.author?.username ?? 'Ghost Note'}`} frame={frame} eager={eager || active} /></div>
        {near && usable && !failed ? (
          <div style={layer}>
            <VideoPlayer
              key={attempt} ref={player} hls={media!.hls_url} src={media!.cdn_url} active={active} preload loop lean fit={cover ? 'cover' : 'contain'} background="transparent"
              label={post.caption ? `Short: ${post.caption.slice(0, 80)}` : 'Short video'} onRatio={setRatio} onBuffering={setBuffering} onPlaying={(p) => { setPlaying(p); if (p) setStarted(true); }} onError={() => setFailed(true)}
            />
          </div>
        ) : null}

        <div onClick={onTap} style={{ ...layer, cursor: 'pointer', touchAction: 'pan-y', WebkitTapHighlightColor: 'transparent' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '46%', pointerEvents: 'none', background: 'linear-gradient(to top, rgba(4,5,12,0.82), rgba(4,5,12,0.38) 45%, transparent)' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 110, pointerEvents: 'none', background: 'linear-gradient(to bottom, rgba(4,5,12,0.42), transparent)' }} />

        {bursts.map((b) => <Heart key={b.id} {...b} color={c.like} onDone={() => setBursts((all) => all.filter((x) => x.id !== b.id))} />)}
        {spinner ? <Centre><ActivityIndicator size="large" color="#fff" aria-label="Buffering" /></Centre> : paused ? <Centre><Glyph><Play size={34} color="#fff" fill="#fff" /></Glyph></Centre> : flash ? (
          <Centre key={flash.id}><Fade onDone={() => setFlash(null)}><Glyph>{flash.kind === 'play' ? <Play size={34} color="#fff" fill="#fff" /> : muted ? <VolumeX size={32} color="#fff" /> : <Volume2 size={32} color="#fff" />}</Glyph></Fade></Centre>
        ) : null}
        {failed || !usable ? (
          <div role="alert" style={{ ...layer, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, background: 'rgba(4,5,12,0.72)' }}>
            <T weight="semibold" color="#fff" align="center">{usable ? 'This short could not be played.' : media?.status === 'failed' || !media ? 'This short is not available.' : 'This short is still processing.'}</T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {usable ? <Button size="sm" title="Try again" onPress={() => { setFailed(false); setBuffering(true); setAttempt((n) => n + 1); }} /> : null}
              <Button size="sm" variant="secondary" title="Next short" onPress={onNext} />
            </View>
          </div>
        ) : null}

        <Tap aria-label={muted ? 'Turn sound on' : 'Turn sound off'} onPress={toggleSound} hover="rgba(0,0,0,0.62)" style={{ position: 'absolute', top: mobile ? ('calc(14px + env(safe-area-inset-top))' as any) : 16, right: 14, width: 42, height: 42, borderRadius: 42, backgroundColor: 'rgba(0,0,0,0.42)', alignItems: 'center', justifyContent: 'center' }}>
          {muted ? <VolumeX size={20} color="#fff" /> : <Volume2 size={20} color="#fff" />}
        </Tap>

        <div style={{ position: 'absolute', left: 16, right: mobile ? 78 : 16, bottom: mobile ? `calc(18px + ${TAB_BAR})` : 24, display: 'flex', flexDirection: 'column', gap: 10, pointerEvents: 'none' }}>
          <Meta post={post} live={near} />
        </div>
        {mobile ? <div style={{ position: 'absolute', right: 8, bottom: `calc(14px + ${TAB_BAR})` }}>{rail}</div> : null}
        {near && usable && !failed ? <Seek player={player} active={active} fallback={post.duration_seconds ?? 0} bottom={mobile ? TAB_BAR : '0px'} /> : null}
      </div>
      {mobile ? null : <div style={{ position: 'absolute', left: '100%', bottom: 0, paddingLeft: 16 }}>{rail}</div>}
    </div>
  );
});

function Meta({ post, live }: { post: Post; live: boolean }) {
  const [open, setOpen] = useState(false);
  const text = withTags(post.caption || post.title, post.hashtags);
  const long = text.length > 84 || text.includes('\n');
  const track = [post.audio_track?.title, post.audio_track?.artist].filter(Boolean).join(' · ');
  return (<>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, pointerEvents: 'auto' }}>
      <Avatar user={post.author} size={38} link />
      <View style={{ flexShrink: 1, minWidth: 0 }}><Username user={post.author} size={15} color="#fff" /></View>
      {live && post.author ? <FollowButton userId={post.author.id} username={post.author.username} /> : null}
    </View>
    {text ? (
      <View style={{ pointerEvents: 'auto', maxHeight: open ? 220 : undefined, ...({ overflowY: open ? 'auto' : 'visible' } as any) }}>
        <T size={14.5} color="#fff" numberOfLines={open || !long ? undefined : 2} style={{ whiteSpace: 'pre-wrap' } as any}><RichText text={text} color="#fff" /></T>
        {long ? <Tap hover={false} aria-expanded={open} onPress={() => setOpen(!open)} style={{ alignSelf: 'flex-start', paddingVertical: 4 }}><T size={13.5} weight="semibold" color="rgba(255,255,255,0.78)">{open ? 'Show less' : 'Show more'}</T></Tap> : null}
      </View>
    ) : null}
    {track ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', maxWidth: '100%', height: 28, paddingHorizontal: 11, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.16)' }}><Music2 size={13} color="#fff" /><T size={12.5} weight="medium" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>{track}</T></View> : null}
  </>);
}

const Rail = ({ children, mobile }: { children: React.ReactNode; mobile: boolean }) => <View style={{ alignItems: 'center', gap: mobile ? 8 : 12, width: 58 }}>{children}</View>;
function Action({ icon, label, count, onPress, pressed, mobile }: { icon: React.ReactNode; label: string; count?: number | null; onPress: () => void; pressed?: boolean; mobile: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 3 }}>
      <Tap aria-label={count ? `${label}, ${count}` : label} aria-pressed={pressed} onPress={onPress} hover={mobile ? false : c.hover} style={[{ width: 50, height: mobile ? 44 : 50, borderRadius: 50, alignItems: 'center', justifyContent: 'center' }, mobile ? ({ filter: 'drop-shadow(0 1px 4px rgba(0,0,0,0.55))' } as any) : { backgroundColor: c.elevated }]}>{icon}</Tap>
      {typeof count === 'number' ? <T size={12.5} weight="semibold" color={mobile ? '#fff' : c.text2} aria-hidden style={mobile ? ({ textShadow: '0 1px 4px rgba(0,0,0,0.6)' } as any) : undefined}>{compact(count)}</T> : null}
    </View>
  );
}

const Centre = ({ children }: { children: React.ReactNode }) => <div style={{ ...layer, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>{children}</div>;
const Glyph = ({ children }: { children: React.ReactNode }) => <div style={{ width: 78, height: 78, borderRadius: 78, background: 'rgba(0,0,0,0.46)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{children}</div>;

function useOnce(frames: Keyframe[], ms: number, onDone: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const a = ref.current!.animate(still ? [{ opacity: 1 }, { opacity: 0 }] : frames, { duration: ms, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'forwards' });
    a.onfinish = onDone;
    return () => { a.onfinish = null; a.cancel(); };
    // plays once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}
function Fade({ children, onDone }: { children: React.ReactNode; onDone: () => void }) {
  return <div ref={useOnce([{ opacity: 1, transform: 'scale(0.8)' }, { opacity: 0, transform: 'scale(1.25)' }], 520, onDone)}>{children}</div>;
}
function Heart({ x, y, id, color, onDone }: Burst & { color: string; onDone: () => void }) {
  const tilt = (id % 41) - 20;
  const at = (dy: number, s: number) => `translate(-50%, calc(-50% - ${dy}px)) rotate(${tilt}deg) scale(${s})`;
  const ref = useOnce([{ opacity: 0, transform: at(0, 0.3) }, { opacity: 1, transform: at(0, 1.2), offset: 0.2 }, { opacity: 1, transform: at(0, 1), offset: 0.5 }, { opacity: 0, transform: at(130, 1.3) }], 950, onDone);
  return <div ref={ref} aria-hidden style={{ position: 'absolute', left: x, top: y, pointerEvents: 'none', filter: 'drop-shadow(0 4px 14px rgba(0,0,0,0.4))' }}><FingerHeartIcon size={104} color={color} /></div>;
}

/** Thin progress line that grows on hover and can be dragged. Drawn outside React so playback never re-renders the slide. */
function Seek({ player, active, fallback, bottom }: { player: React.RefObject<VideoHandle | null>; active: boolean; fallback: number; bottom: string }) {
  const bar = useRef<HTMLDivElement>(null); const fill = useRef<HTMLDivElement>(null); const tip = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const [hot, setHot] = useState(false);
  const total = () => { const d = player.current?.el?.duration; return d && Number.isFinite(d) ? d : fallback; };
  useEffect(() => {
    if (!active) return;
    let raf = 0; let last = -1;
    const draw = () => {
      const d = total(); const t = drag.current !== null ? drag.current * d : player.current?.el?.currentTime ?? 0;
      if (fill.current) fill.current.style.transform = `scaleX(${d ? Math.min(1, t / d) : 0})`;
      if (Math.floor(t) !== last) {
        last = Math.floor(t);
        if (tip.current) tip.current.textContent = `${duration(t)} / ${duration(d)}`;
        bar.current?.setAttribute('aria-valuenow', String(last)); bar.current?.setAttribute('aria-valuemax', String(Math.floor(d))); bar.current?.setAttribute('aria-valuetext', `${duration(t)} of ${duration(d)}`);
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, fallback]);
  const at = (e: React.PointerEvent) => { const b = bar.current!.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)); };
  const end = (seek: boolean) => { if (drag.current !== null && seek) player.current?.seek(drag.current * total()); drag.current = null; setHot(false); };
  return (
    <div
      ref={bar} role="slider" aria-label="Seek" aria-valuemin={0} aria-valuenow={0} aria-valuemax={Math.floor(fallback)} tabIndex={0}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = at(e); setHot(true); }} onPointerMove={(e) => { if (drag.current !== null) drag.current = at(e); }}
      onPointerUp={() => end(true)} onPointerCancel={() => end(false)} onPointerEnter={() => setHot(true)} onPointerLeave={() => { if (drag.current === null) setHot(false); }}
      onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0; if (d) { e.preventDefault(); player.current?.seek(Math.min(total(), Math.max(0, (player.current.el?.currentTime ?? 0) + d))); } }}
      style={{ position: 'absolute', left: 0, right: 0, bottom, height: 18, display: 'flex', alignItems: 'flex-end', cursor: 'pointer', touchAction: 'none' }}
    >
      <div ref={tip} aria-hidden style={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', opacity: hot ? 1 : 0, transition: 'opacity 140ms', pointerEvents: 'none', background: 'rgba(0,0,0,0.72)', color: '#fff', font: '600 13px DMSans_600SemiBold, sans-serif', padding: '4px 10px', borderRadius: 8, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }} />
      <div style={{ width: '100%', height: hot ? 6 : 3, background: 'rgba(255,255,255,0.28)', transition: 'height 140ms' }}>
        <div ref={fill} style={{ height: '100%', background: '#fff', transformOrigin: 'left', transform: 'scaleX(0)' }} />
      </div>
    </div>
  );
}
