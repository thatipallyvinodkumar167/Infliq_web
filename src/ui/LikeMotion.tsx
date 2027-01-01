import React, { useEffect, useRef, useState } from 'react';
import { FingerHeartIcon } from './icons';

const RED = '#FF3B5C';
/** Timings and distances follow the mobile app's FingerHeartBurst (drawn for a 68px hand, scaled by --k). */
const css = `
@keyframes iq-hand{0%{transform:scale(.35) rotate(-14deg);opacity:1}14%{transform:scale(1.27) rotate(6deg)}25%{transform:scale(1.08) rotate(4deg)}36%{transform:scale(.97) rotate(0)}45%,78%{transform:scale(1) rotate(0);opacity:1}100%{transform:scale(.88);opacity:0}}
@keyframes iq-float{0%{transform:translate(0,0) scale(.2);opacity:0}20%{opacity:1}45%{transform:translate(calc(var(--x)*.6*var(--k)),calc(var(--y)*.6*var(--k))) scale(calc(var(--s)*1.12))}76%{transform:translate(calc(var(--x)*var(--k)),calc(var(--y)*var(--k))) scale(var(--s));opacity:1}100%{transform:translate(calc(var(--x)*var(--k)),calc(var(--y)*var(--k))) scale(var(--s));opacity:0}}
@keyframes iq-like{0%{transform:scale(.75)}32%{transform:scale(1.2)}58%{transform:scale(.94)}80%{transform:scale(1.03)}100%{transform:scale(1)}}
@keyframes iq-fadeout{0%,60%{opacity:1}100%{opacity:0}}
.iq-hand{animation:iq-hand 1000ms ease-out both}
.iq-float{position:absolute;animation:iq-float 740ms ease-out both}
.iq-like{animation:iq-like 420ms ease-out}
@media (prefers-reduced-motion:reduce){.iq-hand{animation:iq-fadeout 700ms linear both}.iq-float{display:none}.iq-like{animation:none}}
`;
const Css = () => <style href="iq-like" precedence="default">{css}</style>;
const HEARTS = [{ x: -26, y: -56, s: 1, px: 22, wait: 60, color: '#FF6B93' }, { x: 0, y: -74, s: 1.2, px: 28, wait: 30, color: RED }, { x: 28, y: -52, s: 0.95, px: 20, wait: 90, color: RED }];

/** Finger heart that pops with three hearts floating up. Fills its positioned parent, or sits on `at`. Mount it with a new key to play it again. */
export function LikeBurst({ size = 84, at, onDone }: { size?: number; at?: { x: number; y: number }; onDone: () => void }) {
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => { const t = setTimeout(() => done.current(), 1000); return () => clearTimeout(t); }, []);
  const k = size / 68;
  return (
    <div aria-hidden style={{ position: 'absolute', ...(at ? { left: at.x, top: at.y, width: 0, height: 0 } : { inset: 0 }), display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', zIndex: 5, ['--k' as string]: k }}>
      <Css />
      {HEARTS.map((h) => (
        <svg key={h.x} className="iq-float" width={h.px * k} height={h.px * k} viewBox="0 0 24 24" style={{ animationDelay: `${h.wait}ms`, '--x': `${h.x}px`, '--y': `${h.y}px`, '--s': h.s } as React.CSSProperties}>
          <path fill={h.color} d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
      ))}
      <div className="iq-hand" style={{ display: 'flex', flexShrink: 0, filter: 'drop-shadow(0 3px 8px rgba(0,0,0,.35))' }}><FingerHeartIcon size={size} color={RED} /></div>
    </div>
  );
}

/** Plays the burst each time `on` turns true. */
export function BurstOnLike({ on, size }: { on: boolean; size?: number }) {
  const [n, setN] = useState(0); const was = useRef(on);
  useEffect(() => { if (on && !was.current) setN((x) => x + 1); was.current = on; }, [on]);
  return n ? <LikeBurst key={n} size={size} onDone={() => setN(0)} /> : null;
}

/** Springs its icon each time `on` turns true. Nothing plays for something that was already liked when it appeared. */
export function LikePop({ on, children }: { on: boolean; children: React.ReactNode }) {
  const [n, setN] = useState(0); const was = useRef(on);
  useEffect(() => { if (on && !was.current) setN((x) => x + 1); was.current = on; }, [on]);
  return <><Css /><div key={n} className={n ? 'iq-like' : undefined} style={{ display: 'flex' }}>{children}</div></>;
}
