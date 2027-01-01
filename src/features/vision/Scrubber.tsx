import React, { useEffect, useRef, useState } from 'react';
import type { Chapter } from '@/api/types';
import { duration as clock } from '@/lib/format';
import { useTheme } from '@/theme';
import type { VideoHandle } from '@/video/VideoPlayer';

export const chapterAt = (chapters: Chapter[], t: number) => { let hit: Chapter | undefined; for (const c of chapters) if (c.startSeconds <= t) hit = c; return hit; };
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Seek bar with buffered range, hover time and chapter marks. Painted every frame outside React. */
export function Scrubber({ player, total, chapters, awake, onSeek, onHold }: { player: React.RefObject<VideoHandle | null>; total: number; chapters: Chapter[]; awake: boolean; onSeek: (s: number) => void; onHold: (h: boolean) => void }) {
  const { c } = useTheme();
  const bar = useRef<HTMLDivElement>(null); const done = useRef<HTMLDivElement>(null); const buf = useRef<HTMLDivElement>(null); const knob = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!awake) return;
    let raf = 0; let last = -1;
    const draw = () => {
      const v = player.current?.el; const t = drag.current !== null ? drag.current * total : v?.currentTime ?? 0; const f = total ? clamp(t / total) : 0;
      if (done.current) done.current.style.transform = `scaleX(${f})`;
      if (knob.current) knob.current.style.left = `${f * 100}%`;
      if (buf.current && v && total) {
        let end = 0;
        for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime + 0.5 && v.buffered.end(i) > end) end = v.buffered.end(i);
        buf.current.style.transform = `scaleX(${clamp(end / total)})`;
      }
      if (Math.floor(t) !== last) { last = Math.floor(t); bar.current?.setAttribute('aria-valuenow', String(last)); bar.current?.setAttribute('aria-valuetext', `${clock(t)} of ${clock(total)}`); }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [awake, total, player]);

  const at = (e: React.PointerEvent) => { const b = bar.current!.getBoundingClientRect(); return clamp((e.clientX - b.left) / b.width); };
  const finish = (commit: boolean) => {
    if (drag.current === null) return;
    if (commit) onSeek(drag.current * total);
    drag.current = null; onHold(false);
  };
  const hot = hover !== null; const tipAt = hover ?? 0; const name = hot ? chapterAt(chapters, tipAt * total)?.title : undefined;
  return (
    <div
      ref={bar} role="slider" tabIndex={0} aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.floor(total)} aria-valuenow={0}
      onPointerDown={(e) => { if (!total || e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = at(e); setHover(drag.current); onHold(true); }}
      onPointerMove={(e) => { const f = at(e); if (drag.current !== null) drag.current = f; setHover(f); }}
      onPointerUp={(e) => { finish(true); if (e.pointerType !== 'mouse') setHover(null); }} onPointerCancel={() => { finish(false); setHover(null); }} onPointerLeave={() => { if (drag.current === null) setHover(null); }}
      style={{ position: 'relative', height: 20, display: 'flex', alignItems: 'center', cursor: 'pointer', touchAction: 'none' }}
    >
      <div style={{ position: 'relative', width: '100%', height: hot ? 6 : 4, borderRadius: 6, overflow: 'hidden', background: 'rgba(255,255,255,0.26)', transition: 'height 120ms' }}>
        <div ref={buf} style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.36)', transformOrigin: 'left', transform: 'scaleX(0)' }} />
        {hot ? <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.24)', transformOrigin: 'left', transform: `scaleX(${tipAt})` }} /> : null}
        <div ref={done} style={{ position: 'absolute', inset: 0, background: c.primaryPressed, transformOrigin: 'left', transform: 'scaleX(0)' }} />
        {total ? chapters.filter((x) => x.startSeconds > 0 && x.startSeconds < total).map((x) => <div key={x.startSeconds} style={{ position: 'absolute', top: 0, bottom: 0, left: `${(x.startSeconds / total) * 100}%`, width: 3, marginLeft: -1.5, background: '#05060C' }} />) : null}
      </div>
      <div ref={knob} style={{ position: 'absolute', width: 14, height: 14, marginLeft: -7, borderRadius: 14, background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.5)', transform: `scale(${hot ? 1 : 0})`, transition: 'transform 120ms', pointerEvents: 'none' }} />
      {hot && total ? (
        <div aria-hidden style={{ position: 'absolute', bottom: 24, left: `clamp(44px, ${tipAt * 100}%, calc(100% - 44px))`, transform: 'translateX(-50%)', pointerEvents: 'none', textAlign: 'center', maxWidth: 220, padding: '4px 10px', borderRadius: 8, background: 'rgba(8,10,20,0.88)', color: '#fff', font: '13px DMSans_600SemiBold, sans-serif', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {name ? <div style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div> : null}{clock(tipAt * total)}
        </div>
      ) : null}
    </div>
  );
}
