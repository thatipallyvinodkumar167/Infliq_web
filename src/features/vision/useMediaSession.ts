import { useEffect, useRef } from 'react';
import type { VisionVideo } from '@/api/types';
import { creator, visionTitle } from './data';

type Controls = { play: () => void; pause: () => void; skip: (s: number) => void; seek: (s: number) => void; next?: () => void };
/** Title, picture and buttons on the lock screen, headphones and media keys. */
export function useMediaSession(video: VisionVideo, playing: boolean, c: Controls) {
  const now = useRef(c); now.current = c;
  const art = video.playback?.thumbnailUrl; const title = visionTitle(video); const artist = creator(video); const hasNext = !!c.next;
  useEffect(() => {
    const s = navigator.mediaSession;
    if (!s || typeof MediaMetadata === 'undefined') return;
    s.metadata = new MediaMetadata({ title, artist, artwork: art ? [{ src: art }] : [] });
    const on: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => now.current.play()], ['pause', () => now.current.pause()],
      ['seekbackward', (d) => now.current.skip(-(d.seekOffset || 10))], ['seekforward', (d) => now.current.skip(d.seekOffset || 10)],
      ['seekto', (d) => { if (d.seekTime !== undefined) now.current.seek(d.seekTime); }],
      ...(hasNext ? [['nexttrack', () => now.current.next?.()] as [MediaSessionAction, MediaSessionActionHandler]] : []),
    ];
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => { try { s.setActionHandler(a, h); } catch { /* not supported by this browser */ } };
    on.forEach(([a, h]) => set(a, h));
    return () => { on.forEach(([a]) => set(a, null)); s.metadata = null; s.playbackState = 'none'; };
  }, [title, artist, art, hasNext]);
  useEffect(() => { if (navigator.mediaSession) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'; }, [playing]);
}
