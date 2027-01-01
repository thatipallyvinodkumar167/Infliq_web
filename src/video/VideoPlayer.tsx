import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type HlsType from 'hls.js';
import { create } from 'zustand';
import { storage } from '@/lib/storage';

const SOUND = 'sound';
/**
 * Sound choice is shared by every player and remembered between visits, so unmuting one Short unmutes the next.
 * `muted` is what plays now. It can differ from `wanted` because browsers refuse sound until the visitor has touched the page.
 */
export const useSound = create<{ muted: boolean; wanted: boolean; toggle: () => void }>((set, get) => {
  const wanted = storage.get(SOUND) === 'on';
  return { muted: !wanted, wanted, toggle: () => { const on = get().muted; storage.set(SOUND, on ? 'on' : 'off'); set({ muted: !on, wanted: on }); } };
});

export type Quality = { index: number; label: string };
export type VideoHandle = {
  el: HTMLVideoElement | null; play: () => void; pause: () => void; seek: (s: number) => void;
  /** -1 = Auto. Only useful when the manifest has more than one level. */
  setQuality: (i: number) => void;
};
type Props = {
  hls?: string | null; src?: string | null; poster?: string | null;
  /** Active players attach the stream and play; inactive ones release the network and decoder. */
  active?: boolean; preload?: boolean; loop?: boolean; muted?: boolean; fit?: 'cover' | 'contain'; startAt?: number; label?: string;
  onTime?: (t: number, d: number) => void; onPlaying?: (p: boolean) => void; onEnded?: () => void; onBuffering?: (b: boolean) => void;
  onQualities?: (q: Quality[]) => void; onError?: () => void; onRatio?: (r: number) => void;
  /** The browser refused to start with sound, so playback began muted. Only needed when `muted` is controlled. */
  onSoundBlocked?: () => void;
  /** Fetch less ahead. */
  lean?: boolean;
  /** Letterbox colour. Use 'transparent' to show a backdrop behind the video. */
  background?: string;
};

const HLS_TYPE = 'application/vnd.apple.mpegurl';
/**
 * The CDN keeps some playlists without the CORS header browsers need. Playlists are a few hundred bytes, so once one is
 * refused they are read through this site (see /stream in vercel.json); the video itself still comes from the CDN.
 */
const ON_CDN = /^https:\/\/d3i9ihlcl2p2ds\.cloudfront\.net(\/processed\/[\w-]+\/[\w-]+\.m3u8)$/;
let playlists: 'cdn' | 'site' | 'blocked' = 'cdn';
function playlistLoader(Hls: typeof HlsType) {
  return class extends (Hls.DefaultConfig.loader as any) {
    load(context: any, config: any, on: any) {
      const url: string = context.url; const path = playlists === 'site' ? ON_CDN.exec(url)?.[1] : undefined;
      if (!path) return super.load(context, config, on);
      context.url = `/stream${path}`;
      // Segment addresses are worked out from the playlist's own address, so it has to read as the CDN one again.
      const back = (f?: (...a: any[]) => void, response = false) => f && ((...a: any[]) => { context.url = url; if (response) a[0].url = url; f(...a); });
      super.load(context, config, { ...on, onSuccess: back(on.onSuccess, true), onError: back(on.onError), onTimeout: back(on.onTimeout), onAbort: back(on.onAbort) });
    }
  };
}

/** Seconds fetched ahead. A video waiting its turn takes only enough to start at once. */
// hls.js keeps filling up to maxMaxBufferLength, so that is the real limit. Shorts are often swiped past, so they fetch least.
const bufferFor = (active: boolean, lean?: boolean) => (!active ? { maxBufferLength: 2, maxMaxBufferLength: 4 } : lean ? { maxBufferLength: 8, maxMaxBufferLength: 10 } : { maxBufferLength: 10, maxMaxBufferLength: 30 });

/** Only one video plays at a time. */
let playing: HTMLVideoElement | null = null;
const claim = (v: HTMLVideoElement) => { if (playing && playing !== v && !playing.paused) playing.pause(); playing = v; };

let hlsModule: Promise<typeof HlsType> | null = null;
/** hls.js is its own chunk, fetched the first time a stream is needed. The light build leaves out DRM, subtitles and extra audio tracks, which INFLIQ streams do not have; this file also unpacks video in a worker, off the main thread. */
export const loadHls = () => (hlsModule ??= import('hls.js/dist/hls.light.min.js').then((m) => m.default));

export const VideoPlayer = forwardRef<VideoHandle, Props>(function VideoPlayer(p, ref) {
  const { hls, src, poster, active = true, preload = false, loop = false, fit = 'cover', startAt = 0, label = 'Video', background = '#000' } = p;
  const globalMuted = useSound((s) => s.muted);
  const muted = p.muted ?? globalMuted;
  const el = useRef<HTMLVideoElement>(null);
  const inst = useRef<HlsType | null>(null);
  const cb = useRef(p); cb.current = p;
  const stage = useRef<'none' | 'hls' | 'native' | 'file'>('none');
  const onSourceError = useRef<(() => void) | null>(null);
  const attach = active || preload;
  const [failed, setFailed] = useState(false);
  /** Where this video was when it last let go of its stream, so scrolling back continues instead of starting over. */
  const left = useRef<{ key?: string | null; at: number }>({ at: 0 });

  const start = useCallback(() => {
    const v = el.current;
    if (!v) return;
    const sound = useSound.getState();
    if (cb.current.muted === undefined && sound.muted && sound.wanted && navigator.userActivation?.hasBeenActive) { useSound.setState({ muted: false }); v.muted = false; }
    v.play().catch((e: Error) => {
      if (e?.name !== 'NotAllowedError' || v.muted || el.current !== v) return;
      v.muted = true;
      if (cb.current.muted === undefined) useSound.setState({ muted: true }); else cb.current.onSoundBlocked?.();
      void v.play().catch(() => {});
    });
  }, []);

  useImperativeHandle(ref, () => ({
    get el() { return el.current; },
    play: start, pause: () => el.current?.pause(),
    seek: (s) => { if (el.current) el.current.currentTime = s; },
    setQuality: (i) => { if (inst.current) inst.current.nextLevel = i; },
  }), [start]);

  useEffect(() => {
    const v = el.current;
    if (!v || !attach) return;
    let dead = false;
    setFailed(false);
    const key = hls ?? src;
    const begin = left.current.key === key && left.current.at > 0 ? left.current.at : startAt;
    const drop = () => { inst.current?.destroy(); inst.current = null; };

    // ---------- connection ----------
    let timer: ReturnType<typeof setTimeout> | undefined;
    let waiting: (() => void) | null = null;
    /** Runs `go` after a pause, or as soon as the connection is back. */
    const later = (go: () => void, ms: number) => {
      cb.current.onBuffering?.(true);
      clearTimeout(timer);
      waiting = () => { waiting = null; clearTimeout(timer); if (!dead) go(); };
      // Browsers can wrongly report being offline, so keep trying now and then.
      timer = setTimeout(() => waiting?.(), navigator.onLine ? ms : 15_000);
    };
    const online = () => {
      if (waiting) waiting();
      // Already retrying on its own, but perhaps seconds from the next try.
      else if (inst.current && v.readyState < 3) inst.current.startLoad();
    };
    window.addEventListener('online', online);

    /** Moves to the next source, keeping position, speed and play state. */
    const open = (next: 'native' | 'file', url: string) => {
      const at = v.currentTime || (v.played.length ? 0 : begin); const rate = v.playbackRate; const userPaused = v.paused && v.played.length > 0;
      drop();
      cb.current.onQualities?.([]);
      stage.current = next;
      v.src = url;
      v.addEventListener('loadedmetadata', () => { if (dead) return; if (at) v.currentTime = at; v.playbackRate = rate; }, { once: true });
      if ((cb.current.active ?? true) && !userPaused) v.addEventListener('canplay', start, { once: true });
    };
    const fail = () => { drop(); stage.current = 'none'; setFailed(true); cb.current.onError?.(); };
    /** hls.js, then the browser's own HLS (needs no CORS), then the original file. */
    const fallback = () => {
      if (dead) return;
      if (stage.current === 'hls' && hls && v.canPlayType(HLS_TYPE)) open('native', hls);
      else if (stage.current !== 'file' && src) open('file', src);
      else fail();
    };
    let reopened = 0;
    onSourceError.current = () => {
      const at = stage.current;
      if ((at === 'native' || at === 'file') && (!navigator.onLine || (v.error?.code === 2 && reopened < 3))) {
        const url = at === 'native' ? hls! : src!;
        later(() => open(at, url), 1000 * 2 ** reopened++);
      } else fallback();
    };

    (async () => {
      stage.current = 'hls';
      if (!hls || (playlists === 'blocked' && v.canPlayType(HLS_TYPE))) return fallback();
      const Hls = await loadHls().catch(() => { hlsModule = null; return null; });
      if (dead) return;
      if (!Hls?.isSupported()) return fallback();
      const once = { maxNumRetry: 0, retryDelayMs: 0, maxRetryDelayMs: 0 };
      const h = new Hls({
        // Segments run to several megabytes: play the first one while it is still arriving instead of waiting for all of it.
        progressive: true,
        capLevelToPlayerSize: true, startLevel: -1, ...bufferFor(cb.current.active ?? true, cb.current.lean), backBufferLength: 20,
        pLoader: playlistLoader(Hls) as any, startPosition: begin || -1, enableWorker: true,
        manifestLoadPolicy: { default: { maxTimeToFirstByteMs: 6000, maxLoadTimeMs: 10000, timeoutRetry: once, errorRetry: once } },
      });
      inst.current = h;
      let recovered = 0; let tries = 0; let parsed = false; let viaSite = playlists === 'site';
      h.on(Hls.Events.FRAG_BUFFERED, () => { tries = 0; });
      h.on(Hls.Events.MANIFEST_PARSED, (_e, d) => {
        parsed = true;
        cb.current.onQualities?.(d.levels.length > 1 ? [{ index: -1, label: 'Auto' }, ...d.levels.map((l, i) => ({ index: i, label: l.height ? `${l.height}p` : `${Math.round(l.bitrate / 1000)} kbps` })).reverse()] : []);
      });
      h.on(Hls.Events.ERROR, (_e, d) => {
        if (!d.fatal || inst.current !== h) return;
        // One repair per half minute: a long video may hit two bad spots, a broken one would loop.
        if (d.type === Hls.ErrorTypes.MEDIA_ERROR && Date.now() - recovered > 30_000) { recovered = Date.now(); h.recoverMediaError(); return; }
        if (d.type === Hls.ErrorTypes.NETWORK_ERROR) {
          const refused = (d.response?.code ?? 0) >= 400 && d.response!.code! < 500;
          if (!navigator.onLine) { later(() => (parsed ? h.startLoad() : h.loadSource(hls)), 0); return; }
          if (parsed && !refused && tries < 4) { later(() => h.startLoad(), 1000 * 2 ** tries++); return; }
          // A response with no status while online is a CORS block; a 404 or a timeout says nothing about other videos.
          if (d.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR && !d.response?.code && !viaSite) {
            if (playlists === 'cdn') playlists = ON_CDN.test(hls) ? 'site' : 'blocked';
            if (playlists === 'site') { viaSite = true; h.loadSource(hls); return; }
          }
        }
        // Not a playlist at all: this host has no /stream address.
        if (d.details === Hls.ErrorDetails.MANIFEST_PARSING_ERROR && viaSite) playlists = 'blocked';
        fallback();
      });
      h.loadSource(hls); h.attachMedia(v);
    })();
    return () => {
      dead = true; clearTimeout(timer); window.removeEventListener('online', online); onSourceError.current = null;
      left.current = { key, at: v.ended ? 0 : v.currentTime || begin };
      stage.current = 'none'; drop(); v.removeEventListener('canplay', start); v.pause(); v.removeAttribute('src'); v.load(); if (playing === v) playing = null;
    };
    // startAt only applies on first attach
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hls, src, attach]);

  useEffect(() => {
    const v = el.current;
    if (!v) return;
    if (inst.current) Object.assign(inst.current.config, bufferFor(active, cb.current.lean));
    if (!active) { v.pause(); return; }
    if (v.readyState >= 2) start(); else v.addEventListener('canplay', start, { once: true });
    return () => v.removeEventListener('canplay', start);
  }, [active, hls, src, start]);

  useEffect(() => { if (el.current) el.current.muted = muted; }, [muted]);

  return (
    <video
      ref={el} aria-label={label} poster={poster || undefined} loop={loop} muted={muted} playsInline preload={active ? 'auto' : attach ? 'metadata' : 'none'}
      onLoadedMetadata={(e) => { const v = e.currentTarget; if (v.videoWidth) cb.current.onRatio?.(v.videoWidth / v.videoHeight); }}
      onTimeUpdate={(e) => cb.current.onTime?.(e.currentTarget.currentTime, e.currentTarget.duration || 0)}
      onPlay={(e) => { claim(e.currentTarget); cb.current.onPlaying?.(true); }} onPause={() => cb.current.onPlaying?.(false)} onEnded={() => cb.current.onEnded?.()}
      onWaiting={() => cb.current.onBuffering?.(true)} onPlaying={() => cb.current.onBuffering?.(false)} onCanPlay={() => cb.current.onBuffering?.(false)}
      // hls.js recovers its own media errors; only the native and file stages are handled here.
      onError={(e) => { if (e.currentTarget.error && (stage.current === 'native' || stage.current === 'file')) onSourceError.current?.(); }}
      data-failed={failed || undefined}
      style={{ width: '100%', height: '100%', objectFit: fit, display: 'block', background }}
    />
  );
});
