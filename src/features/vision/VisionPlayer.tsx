import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Check, Maximize, Minimize, Pause, PictureInPicture2, Play, RectangleHorizontal, RotateCcw, RotateCw, Settings, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { queryClient } from '@/api/query';
import type { VisionVideo } from '@/api/types';
import { useAuth } from '@/auth/store';
import { duration as clock } from '@/lib/format';
import { DarkZone, useLayout, useTheme } from '@/theme';
import { Button, T, Tap } from '@/ui';
import { Backdrop, Poster, fits } from '@/video/Backdrop';
import { useVideoKeys } from '@/video/keys';
import { useDelayed } from '@/video/useDelayed';
import { useRecordView } from '@/video/useRecordView';
import { VideoPlayer, type Quality, type VideoHandle } from '@/video/VideoPlayer';
import { isPlayable, rememberProgress, resumePoint, visionTitle } from './data';
import { usePlayerPrefs } from './prefs';
import { dropUnsaved, keepUnsaved, unsavedPoint } from './unsaved';
import { useMediaSession } from './useMediaSession';
import { Scrubber, chapterAt } from './Scrubber';

const layer = { position: 'absolute', inset: 0 } as const;
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const MAX_SECONDS = 14400;
const COUNTDOWN = 6;

export type PlayerHandle = { seek: (s: number) => void };
type Props = { video: VisionVideo; next?: VisionVideo; onNext: (v: VisionVideo) => void; onSecond?: (s: number) => void; theatre: boolean; canTheatre: boolean };

/** The frame outlives the video inside it, so full screen survives moving to the next one. */
export const VisionPlayer = forwardRef<PlayerHandle, Props>(function VisionPlayer(p, ref) {
  const box = useRef<HTMLDivElement>(null);
  const { isMobile } = useLayout();
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(!!box.current && document.fullscreenElement === box.current);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  return (
    <DarkZone>
      <div ref={box} tabIndex={-1} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#000', borderRadius: full || isMobile || p.theatre ? 0 : 18, outline: 'none' }}>
        <Core key={p.video.id} {...p} ref={ref} box={box} full={full} />
      </div>
    </DarkZone>
  );
});

const Core = forwardRef<PlayerHandle, Props & { box: React.RefObject<HTMLDivElement | null>; full: boolean }>(function Core({ video, next, onNext, onSecond, theatre, canTheatre, box, full }, ref) {
  const { isMobile } = useLayout();
  const prefs = usePlayerPrefs();
  const authed = useAuth((s) => s.status === 'authed');
  const player = useRef<VideoHandle>(null);
  const pb = video.playback;
  const usable = isPlayable(video);

  const resumeAt = useMemo(() => unsavedPoint(video.id), [video.id]) ?? resumePoint(video);
  const [startAt, setStartAt] = useState(resumeAt);
  const [resumed, setResumed] = useState(resumeAt);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [ended, setEnded] = useState(false);
  const [sec, setSec] = useState(Math.floor(resumeAt));
  const [total, setTotal] = useState(video.durationSeconds ?? 0);
  const [ratio, setRatio] = useState(16 / 9);
  const [levels, setLevels] = useState<Quality[]>([]);
  const [level, setLevel] = useState(-1);
  const [blocked, setBlocked] = useState(false);
  const [menu, setMenu] = useState(false);
  const [held, setHeld] = useState(false);
  const [awake, setAwake] = useState(true);
  const [flash, setFlash] = useState<{ id: number; node: React.ReactNode; side?: 'left' | 'right' } | null>(null);
  const pos = useRef(resumeAt); const len = useRef(video.durationSeconds ?? 0);

  const muted = prefs.muted || blocked;
  const spinner = useDelayed(buffering && usable && !failed && !ended, 300);
  const cover = fits(ratio, 16 / 9);
  const chapters = useMemo(() => [...(video.chapters ?? [])].sort((a, b) => a.startSeconds - b.startSeconds), [video.chapters]);
  const chapter = chapterAt(chapters, sec);
  useRecordView(video.id, playing);

  // ---------- transport ----------
  const seek = useCallback((s: number) => {
    const t = Math.min(len.current || Infinity, Math.max(0, s));
    player.current?.seek(t); pos.current = t; setSec(Math.floor(t)); setEnded(false);
  }, []);
  const toggle = useCallback(() => {
    const v = player.current?.el;
    if (!v) return;
    if (v.paused) { setEnded(false); player.current!.play(); setFlash({ id: Date.now(), node: <Play size={32} color="#fff" fill="#fff" /> }); } else { v.pause(); setFlash({ id: Date.now(), node: <Pause size={32} color="#fff" fill="#fff" /> }); }
  }, []);
  const skip = useCallback((d: number) => {
    seek((player.current?.el?.currentTime ?? pos.current) + d);
    setFlash({ id: Date.now(), side: d < 0 ? 'left' : 'right', node: <T weight="bold" color="#fff">{d < 0 ? `- ${-d}` : `+ ${d}`}s</T> });
  }, [seek]);
  useImperativeHandle(ref, () => ({ seek: (s) => { seek(s); player.current?.play(); } }), [seek]);
  useMediaSession(video, playing, { play: () => { setEnded(false); player.current?.play(); }, pause: () => player.current?.pause(), skip, seek, next: next ? () => onNext(next) : undefined });

  const setMuted = (m: boolean) => { setBlocked(false); prefs.set({ muted: m, ...(!m && prefs.volume === 0 ? { volume: 0.5 } : {}) }); };
  const setVolume = (v: number) => { const n = Math.round(Math.min(1, Math.max(0, v)) * 100) / 100; setBlocked(false); prefs.set({ volume: n, muted: n === 0 }); };
  useEffect(() => { const v = player.current?.el; if (v) v.volume = prefs.volume; }, [prefs.volume, attempt]);
  useEffect(() => { const v = player.current?.el; if (v) v.playbackRate = prefs.rate; }, [prefs.rate, started]);

  const toggleFull = () => {
    const el = box.current; const v = player.current?.el as any;
    if (document.fullscreenElement) { void document.exitFullscreen(); return; }
    // iPhone Safari can only make the video element itself full screen.
    if (!el?.requestFullscreen) { v?.webkitEnterFullscreen?.(); return; }
    void el.requestFullscreen().then(() => { if (ratio > 1) (screen.orientation as any)?.lock?.('landscape')?.catch?.(() => {}); }).catch(() => {});
  };
  const canPip = typeof document !== 'undefined' && document.pictureInPictureEnabled;
  const togglePip = () => { const v = player.current?.el; if (document.pictureInPictureElement) void document.exitPictureInPicture(); else void v?.requestPictureInPicture?.().catch(() => {}); };

  // The saved position can arrive after a list copy of the video has already started.
  useEffect(() => { if (resumeAt && !startAt && pos.current < 3) { seek(resumeAt); setStartAt(resumeAt); setResumed(resumeAt); } }, [resumeAt, startAt, seek]);
  useEffect(() => { if (!resumed || !started) return; const t = setTimeout(() => setResumed(0), 8000); return () => clearTimeout(t); }, [resumed, started]);

  // ---------- progress ----------
  const saved = useRef(resumeAt);
  const sending = useRef<Promise<unknown>>(Promise.resolve());
  const save = useRef((): Promise<unknown> => sending.current);
  save.current = () => {
    if (!authed || !started || Math.abs(pos.current - saved.current) < 1) return sending.current;
    const t = pos.current; saved.current = t;
    const d = Math.min(MAX_SECONDS, len.current);
    keepUnsaved(video.id, t, d);
    sending.current = api.vision.progress(video.id, Math.min(MAX_SECONDS, t), d >= 1 ? d : undefined).then(() => dropUnsaved(video.id, t)).catch(() => {});
    return sending.current;
  };
  useEffect(() => { if (!playing) return; const t = setInterval(() => void save.current(), 10_000); return () => { clearInterval(t); void save.current(); }; }, [playing]);
  const touched = useRef(false); touched.current ||= started;
  useEffect(() => {
    const id = video.id;
    const leave = () => { if (document.visibilityState === 'hidden') void save.current(); };
    document.addEventListener('visibilitychange', leave); window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', leave); window.removeEventListener('pagehide', leave);
      if (!touched.current) return;
      rememberProgress(id, pos.current, len.current);
      void save.current().then(() => queryClient.invalidateQueries({ queryKey: ['vision', 'continue'] }));
    };
  }, [video.id]);

  // ---------- controls visibility ----------
  const nap = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wake = useCallback(() => { setAwake(true); if (nap.current) clearTimeout(nap.current); nap.current = setTimeout(() => setAwake(false), 2800); }, []);
  useEffect(() => { wake(); return () => { if (nap.current) clearTimeout(nap.current); }; }, [wake, playing]);
  const shown = awake || !playing || menu || held;

  useVideoKeys((k, e) => {
    if (!usable || failed) return false;
    const inside = full || !!box.current?.contains(e.target as Node);
    const slider = (e.target as HTMLElement)?.getAttribute?.('role') === 'slider';
    const act = (f: () => void) => { wake(); f(); return true; };
    if (/^[0-9]$/.test(k)) return act(() => seek((len.current * Number(k)) / 10));
    switch (k) {
      case ' ': case 'k': return act(toggle);
      case 'j': return act(() => skip(-10));
      case 'l': return act(() => skip(10));
      case 'ArrowLeft': return act(() => skip(-5));
      case 'ArrowRight': return act(() => skip(5));
      // Up and down scroll the page unless the player has focus.
      case 'ArrowUp': return inside && !slider ? act(() => setVolume(prefs.volume + 0.05)) : false;
      case 'ArrowDown': return inside && !slider ? act(() => setVolume(prefs.volume - 0.05)) : false;
      case 'm': return act(() => setMuted(!muted));
      case 'f': return act(toggleFull);
      case 't': return canTheatre && !full ? act(() => prefs.set({ theatre: !theatre })) : false;
      case 'Escape': if (menu) { setMenu(false); return true; } return false;
      default: return false;
    }
  });

  // Mouse: click plays, double click goes full screen. Touch: tap shows controls, double tap on a side skips.
  const pointer = useRef('mouse'); const lastTap = useRef(0);
  const onSurface = (e: React.MouseEvent<HTMLDivElement>) => {
    if (menu) { setMenu(false); return; }
    if (pointer.current === 'mouse') { toggle(); return; }
    const b = e.currentTarget.getBoundingClientRect(); const f = (e.clientX - b.left) / b.width; const now = Date.now();
    if (now - lastTap.current < 300 && (f < 0.35 || f > 0.65)) { lastTap.current = 0; skip(f < 0.5 ? -10 : 10); return; }
    lastTap.current = now;
    if (shown && playing) setAwake(false); else wake();
  };

  // ---------- up next ----------
  const [count, setCount] = useState<number | null>(null);
  const onEnd = () => {
    setEnded(true); setPlaying(false); pos.current = len.current; void save.current();
    if (next && prefs.autoplay) setCount(COUNTDOWN);
  };
  useEffect(() => { if (!ended || !prefs.autoplay) setCount(null); }, [ended, prefs.autoplay]);
  useEffect(() => {
    if (count === null || !next) return;
    const t = setTimeout(() => {
      // Never leave while the viewer is writing a comment.
      const a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !box.current?.contains(a)) { setCount(null); return; }
      if (count <= 1) onNext(next); else setCount(count - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [count, next]); // eslint-disable-line react-hooks/exhaustive-deps

  const VolumeGlyph = muted || prefs.volume === 0 ? VolumeX : prefs.volume < 0.5 ? Volume1 : Volume2;
  const big = !isMobile || full;
  return (
    <div
      onPointerDownCapture={(e) => { pointer.current = e.pointerType; }} onPointerMove={(e) => { if (e.pointerType === 'mouse') wake(); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAwake(false); }} onFocusCapture={wake}
      // After a mouse click, hand focus back to the player so Space keeps meaning play / pause.
      onClickCapture={(e) => { if (e.detail > 0 && !(e.target as HTMLElement).closest('input, a')) box.current?.focus({ preventScroll: true }); }}
      style={{ ...layer, cursor: shown ? 'default' : 'none' }}
    >
      {cover ? null : <Backdrop uri={pb?.thumbnailUrl} dim={0.32} />}
      <div style={{ ...layer, opacity: started && !cover ? 0 : 1 }}><Poster uri={pb?.thumbnailUrl} alt="" frame={16 / 9} eager onRatio={setRatio} /></div>
      {usable && !failed ? (
        <div style={layer}>
          <VideoPlayer
            key={attempt} ref={player} hls={pb!.hlsUrl} src={pb!.cdnUrl} active muted={muted} fit="contain" background="transparent" startAt={startAt} label={visionTitle(video)}
            onSoundBlocked={() => setBlocked(true)} onQualities={(q) => { setLevels(q); setLevel(-1); }} onRatio={setRatio} onBuffering={setBuffering} onEnded={onEnd} onError={() => setFailed(true)}
            onPlaying={(p) => { setPlaying(p); if (p) { setStarted(true); setEnded(false); } }}
            onTime={(t, d) => { if (t > 0) pos.current = t; if (d && Number.isFinite(d) && d !== len.current) { len.current = d; setTotal(d); } const s = Math.floor(t); if (s !== sec) { setSec(s); onSecond?.(s); } }}
          />
        </div>
      ) : null}
      <div onClick={onSurface} onDoubleClick={() => { if (pointer.current === 'mouse') toggleFull(); }} style={{ ...layer, WebkitTapHighlightColor: 'transparent' }} />

      {spinner ? <Centre><ActivityIndicator size="large" color="#fff" aria-label="Buffering" /></Centre> : null}
      {flash && !spinner ? <Flash key={flash.id} side={flash.side} onDone={() => setFlash(null)}>{flash.node}</Flash> : null}

      {failed || !usable ? (
        <div role="alert" style={{ ...layer, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', justifyContent: 'center', padding: 24, background: 'rgba(4,5,12,0.78)' }}>
          <T size={17} weight="bold" color="#fff" align="center">{usable ? 'This video could not be played' : 'This video is not available'}</T>
          <T color="rgba(255,255,255,0.76)" align="center">{usable ? 'Check your connection and try again.' : 'It could not be processed by the server.'}</T>
          {usable ? <Button title="Try again" onPress={() => { setStartAt(pos.current); setFailed(false); setBuffering(true); setStarted(false); setAttempt((n) => n + 1); }} /> : null}
        </div>
      ) : (<>
        {blocked && playing ? <Tap onPress={() => setMuted(false)} hover="#fff" style={{ position: 'absolute', top: 14, left: 14, flexDirection: 'row', gap: 8, alignItems: 'center', height: 38, paddingHorizontal: 14, borderRadius: 38, backgroundColor: 'rgba(255,255,255,0.92)' }}><VolumeX size={17} color="#101828" /><T size={13.5} weight="semibold" color="#101828">Turn sound on</T></Tap> : null}
        {resumed && started && !ended ? (
          <div role="status" style={{ position: 'absolute', left: 14, bottom: big ? 88 : 70, display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 14, height: 40, borderRadius: 40, background: 'rgba(8,10,20,0.86)' }}>
            <T size={13.5} color="#fff">Resumed at {clock(resumed)}</T>
            <Tap onPress={() => { seek(0); setResumed(0); player.current?.play(); }} hover="rgba(255,255,255,0.14)" style={{ height: 40, paddingHorizontal: 14, borderRadius: 40, justifyContent: 'center' }}><T size={13.5} weight="bold" color="#C9B6FF">Start over</T></Tap>
          </div>
        ) : null}

        {!big && shown && !ended && !spinner ? (
          <Centre><div style={{ display: 'flex', gap: 30, alignItems: 'center', pointerEvents: 'auto' }} onPointerDown={wake}>
            <Ctl label="Back 10 seconds" onPress={() => skip(-10)} dark><RotateCcw size={22} color="#fff" /></Ctl>
            <Ctl label={playing ? 'Pause' : 'Play'} onPress={toggle} dark size={62}>{playing ? <Pause size={28} color="#fff" fill="#fff" /> : <Play size={28} color="#fff" fill="#fff" />}</Ctl>
            <Ctl label="Forward 10 seconds" onPress={() => skip(10)} dark><RotateCw size={22} color="#fff" /></Ctl>
          </div></Centre>
        ) : null}

        {ended ? <EndCard next={next} count={count} onReplay={() => { seek(0); player.current?.play(); }} onNext={onNext} onCancel={() => setCount(null)} /> : null}

        {menu ? (
          <div role="menu" aria-label="Playback settings" style={{ position: 'absolute', right: 14, bottom: big ? 76 : 60, width: 220, maxHeight: 'calc(100% - 100px)', overflowY: 'auto', background: 'rgba(12,14,28,0.96)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: 8, zIndex: 3 }}>
            <MenuTitle>Speed</MenuTitle>
            {SPEEDS.map((s) => <MenuItem key={s} on={prefs.rate === s} label={s === 1 ? 'Normal' : `${s}x`} onPress={() => { prefs.set({ rate: s }); setMenu(false); }} />)}
            {levels.length > 1 ? <><MenuTitle>Quality</MenuTitle>{levels.map((q) => <MenuItem key={q.index} on={level === q.index} label={q.label} onPress={() => { player.current?.setQuality(q.index); setLevel(q.index); setMenu(false); }} />)}</> : null}
          </div>
        ) : null}

        <div onPointerDown={wake} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: big ? '44px 16px 10px' : '30px 10px 4px', background: 'linear-gradient(to top, rgba(4,5,12,0.86), rgba(4,5,12,0.4) 60%, transparent)', opacity: shown ? 1 : 0, pointerEvents: shown ? 'auto' : 'none', transition: 'opacity 180ms', zIndex: 2 }}>
          <Scrubber player={player} total={total} chapters={chapters} awake={shown} onSeek={seek} onHold={setHeld} />
          <div style={{ display: 'flex', alignItems: 'center', gap: big ? 4 : 0 }}>
            {big ? <Ctl label={ended ? 'Replay' : playing ? 'Pause' : 'Play'} hint="k" onPress={toggle}>{ended ? <RotateCcw size={22} color="#fff" /> : playing ? <Pause size={23} color="#fff" fill="#fff" /> : <Play size={23} color="#fff" fill="#fff" />}</Ctl> : null}
            {big && next ? <Ctl label="Next video" onPress={() => onNext(next)}><SkipForward size={21} color="#fff" fill="#fff" /></Ctl> : null}
            <Ctl label={muted ? 'Turn sound on' : 'Turn sound off'} hint="m" onPress={() => setMuted(!muted)}><VolumeGlyph size={22} color="#fff" /></Ctl>
            {big ? <input type="range" aria-label="Volume" min={0} max={1} step={0.05} value={muted ? 0 : prefs.volume} onChange={(e) => setVolume(Number(e.target.value))} style={{ width: 84, height: 20, accentColor: '#fff', cursor: 'pointer', marginRight: 8 }} /> : null}
            <T size={13} weight="medium" color="#fff" numberOfLines={1} style={{ fontVariant: ['tabular-nums'], paddingHorizontal: 4 }}>{clock(sec)} / {clock(total)}</T>
            {big && chapter ? <T size={13} color="rgba(255,255,255,0.8)" numberOfLines={1} style={{ flexShrink: 1, minWidth: 0 }}>· {chapter.title}</T> : null}
            <div style={{ flex: 1 }} />
            <Ctl label="Playback settings" expanded={menu} onPress={() => setMenu((m) => !m)}><Settings size={21} color="#fff" />{prefs.rate !== 1 ? <View style={{ position: 'absolute', top: 2, right: -2, backgroundColor: '#5F03FF', borderRadius: 8, paddingHorizontal: 4 }}><T size={10} lh={14} weight="bold" color="#fff">{prefs.rate}x</T></View> : null}</Ctl>
            {canPip && big ? <Ctl label="Picture in picture" onPress={togglePip}><PictureInPicture2 size={21} color="#fff" /></Ctl> : null}
            {canTheatre && !full ? <Ctl label={theatre ? 'Default view' : 'Theatre mode'} hint="t" onPress={() => prefs.set({ theatre: !theatre })}><RectangleHorizontal size={22} color="#fff" fill={theatre ? 'rgba(255,255,255,0.35)' : 'none'} /></Ctl> : null}
            <Ctl label={full ? 'Exit full screen' : 'Full screen'} hint="f" onPress={toggleFull}>{full ? <Minimize size={21} color="#fff" /> : <Maximize size={21} color="#fff" />}</Ctl>
          </div>
        </div>
      </>)}
    </div>
  );
});

function Ctl({ label, hint, onPress, children, dark, size = 42, expanded }: { label: string; hint?: string; onPress: () => void; children: React.ReactNode; dark?: boolean; size?: number; expanded?: boolean }) {
  return <Tap aria-label={label} aria-expanded={expanded} {...({ title: hint ? `${label} (${hint})` : label } as any)} onPress={onPress} hover="rgba(255,255,255,0.18)" style={{ width: size, height: size, borderRadius: size, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(0,0,0,0.5)' : undefined }}>{children}</Tap>;
}
const MenuTitle = ({ children }: { children: string }) => <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4 }}><T size={12.5} weight="semibold" color="rgba(255,255,255,0.62)">{children}</T></View>;
const MenuItem = ({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) => (
  <Tap role={'menuitemradio' as any} aria-checked={on} onPress={onPress} hover="rgba(255,255,255,0.1)" style={{ flexDirection: 'row', alignItems: 'center', height: 36, paddingHorizontal: 12, borderRadius: 10 }}><T size={14} weight={on ? 'bold' : 'medium'} color="#fff" style={{ flex: 1 }}>{label}</T>{on ? <Check size={16} color="#C9B6FF" /> : null}</Tap>
);
const Centre = ({ children }: { children: React.ReactNode }) => <div style={{ ...layer, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>{children}</div>;

function Flash({ children, side, onDone }: { children: React.ReactNode; side?: 'left' | 'right'; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const a = ref.current!.animate([{ opacity: 1, transform: 'scale(0.85)' }, { opacity: 0, transform: 'scale(1.2)' }], { duration: 560, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = onDone;
    return () => { a.onfinish = null; a.cancel(); };
    // plays once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div aria-hidden style={{ ...layer, display: 'flex', alignItems: 'center', justifyContent: side === 'left' ? 'flex-start' : side === 'right' ? 'flex-end' : 'center', padding: '0 14%', pointerEvents: 'none' }}>
      <div ref={ref} style={{ width: 76, height: 76, borderRadius: 76, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
    </div>
  );
}

function EndCard({ next, count, onReplay, onNext, onCancel }: { next?: VisionVideo; count: number | null; onReplay: () => void; onNext: (v: VisionVideo) => void; onCancel: () => void }) {
  const { c } = useTheme(); const { isMobile } = useLayout();
  return (
    <div style={{ ...layer, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: isMobile ? 10 : 16, padding: '12px 20px 56px', background: 'rgba(4,5,12,0.84)' }}>
      {next ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, maxWidth: 460 }}>
          <div style={{ position: 'relative', width: isMobile ? 120 : 190, aspectRatio: '16/9', borderRadius: 12, overflow: 'hidden', background: c.elevated, flexShrink: 0 }}><Poster uri={next.playback?.thumbnailUrl} alt="" frame={16 / 9} eager /></div>
          <View style={{ flexShrink: 1, minWidth: 0, gap: 3 }}>
            <T size={13} color="rgba(255,255,255,0.72)" role="status">{count !== null ? `Up next in ${count}` : 'Up next'}</T>
            <T size={isMobile ? 15 : 17} weight="bold" color="#fff" numberOfLines={2}>{visionTitle(next)}</T>
            {next.author ? <T size={13} color="rgba(255,255,255,0.72)" numberOfLines={1}>{next.author.username}</T> : null}
          </View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {count !== null ? <Button size="sm" variant="secondary" title="Cancel" onPress={onCancel} /> : <Button size="sm" variant={next ? 'secondary' : 'primary'} icon={RotateCcw} title="Watch again" onPress={onReplay} />}
        {next ? <Button size="sm" title="Play now" onPress={() => onNext(next)} /> : null}
      </View>
    </div>
  );
}
