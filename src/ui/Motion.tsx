import React, { useEffect, useState } from 'react';
import { usePathname } from 'expo-router';
import { Bell, Check } from 'lucide-react-native';
import { create } from 'zustand';
import { LogoMark } from './icons';

/* Every animation here is decoration: it never takes clicks, delays an action or holds data. */

const BRAND = 'linear-gradient(135deg,#13197D,#5F03FF 55%,#9B62FF)';
const DISC = 'linear-gradient(135deg,#5F03FF,#A855F7)';
const css = `
@keyframes iq-cover{0%{opacity:0}7%,80%{opacity:1;transform:none}100%{opacity:0;transform:scale(1.12)}}
@keyframes iq-logo{0%{transform:scale(0) rotate(-50deg)}55%{transform:scale(1.18) rotate(8deg)}78%{transform:scale(.95) rotate(-2deg)}100%{transform:none}}
@keyframes iq-wave{0%{transform:scale(.7);opacity:.55}100%{transform:scale(3.4);opacity:0}}
@keyframes iq-up{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
@keyframes iq-bit{0%{transform:translate(0,0);opacity:0}8%{opacity:1}35%{transform:translate(var(--x),var(--y)) rotate(calc(var(--r)*.4));animation-timing-function:ease-in}70%{opacity:1}100%{transform:translate(calc(var(--x)*1.2),calc(var(--y) + var(--f))) rotate(var(--r));opacity:0}}
@keyframes iq-disc{0%{transform:scale(0)}18%{transform:scale(1.18)}28%,72%{transform:none;opacity:1}100%{transform:translateY(-120px);opacity:0}}
@keyframes iq-bell{0%{transform:translate(-50%,-150px)}16%{transform:translate(-50%,10px)}24%,82%{transform:translate(-50%,0);opacity:1}100%{transform:translate(-50%,0) scale(.5);opacity:0}}
@keyframes iq-ring{0%,100%{transform:none}14%{transform:rotate(22deg)}28%{transform:rotate(-20deg)}42%{transform:rotate(16deg)}56%{transform:rotate(-13deg)}70%{transform:rotate(9deg)}85%{transform:rotate(-5deg)}}
@keyframes iq-sweep{from{transform:translateX(-60vw)}to{transform:translateX(100vw)}}
@keyframes iq-settle{from{opacity:.35;transform:translateY(22px)}to{opacity:1;transform:none}}
@keyframes iq-fresh{0%{opacity:0;transform:translateY(40px) scale(.88)}60%{opacity:1;transform:translateY(-4px) scale(1.02)}100%{transform:none}}
@keyframes iq-glow{0%{box-shadow:0 0 0 8px rgba(139,92,246,.24);background-color:rgba(139,92,246,.24)}100%{box-shadow:0 0 0 8px rgba(139,92,246,0);background-color:rgba(139,92,246,0)}}
@keyframes iq-shake{0%,100%{transform:none}15%{transform:translateX(-9px)}35%{transform:translateX(8px)}55%{transform:translateX(-6px)}75%{transform:translateX(4px)}}
@keyframes iq-pop{0%{transform:scale(.8)}50%{transform:scale(1.14)}100%{transform:none}}
.iq-settle{animation:iq-settle 420ms cubic-bezier(.2,.8,.3,1) backwards}
.iq-fresh{animation:iq-fresh 420ms ease-out backwards}
.iq-glow{animation:iq-glow 1500ms ease-out;border-radius:12px}
.iq-shake{animation:iq-shake 420ms linear}
.iq-pop{animation:iq-pop 320ms ease-out}
@media (prefers-reduced-motion:reduce){.iq-settle,.iq-fresh,.iq-glow,.iq-shake,.iq-pop{animation:none}}
`;
export const MotionCss = () => <style href="iq-motion" precedence="default">{css}</style>;

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!document.getElementById('infliq-reduce-motion');

type Kind = 'login' | 'signup' | 'published';
const useMotion = create<{ show: { id: number; kind: Kind; name?: string } | null; bell: number }>(() => ({ show: null, bell: 0 }));
let n = 0;
/** Plays the animation for logging in, signing up or publishing. */
export const celebrate = (kind: Kind, name?: string | null) => { if (!still()) useMotion.setState({ show: { id: ++n, kind, name: name?.trim().split(/\s+/)[0] || undefined } }); };
/** Drops a ringing bell in for a notification that just arrived. */
export const ringBell = () => { if (!still() && !document.hidden) useMotion.setState((s) => (s.bell ? s : { bell: ++n })); };

const COLORS = ['#EAFF00', '#00B2FF', '#FF4F64', '#FFFFFF', '#B892FF', '#FF9363'];
/** Fixed pseudo-random pieces, the same ones the app uses. */
const BITS = Array.from({ length: 34 }, (_, i) => {
  const a = i * 2.4 + ((i * 7) % 5) * 0.17; const reach = 84 + ((i * 61) % 131); const dot = i % 3 === 0;
  return { '--x': `${Math.round(Math.cos(a) * reach)}px`, '--y': `${Math.round(Math.sin(a) * reach * 0.85 - 70)}px`, '--f': `${150 + ((i * 37) % 130)}px`, '--r': `${(i % 2 ? 1 : -1) * (240 + ((i * 71) % 300))}deg`, width: dot ? 8 : 7, height: dot ? 8 : 13, borderRadius: dot ? 8 : 2, background: COLORS[i % COLORS.length] };
});
const Confetti = ({ ms, wait }: { ms: number; wait: number }) => <>{BITS.map((b, i) => <i key={i} style={{ position: 'absolute', animation: `iq-bit ${ms}ms ${wait}ms ease-out both`, ...b } as React.CSSProperties} />)}</>;

const center: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center' };
const layer: React.CSSProperties = { position: 'fixed', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 2000, flexDirection: 'column', ...center };
const stage: React.CSSProperties = { position: 'relative', width: 150, height: 150, ...center };
const word: React.CSSProperties = { fontFamily: 'DMSans_500Medium, DM Sans, sans-serif', color: '#fff', textAlign: 'center' };

function Welcome({ kind, name }: { kind: Kind; name?: string }) {
  const isNew = kind === 'signup';
  return (
    <div aria-hidden style={{ ...layer, background: BRAND, animation: `iq-cover ${isNew ? 2500 : 1700}ms linear both` }}>
      <div style={stage}>
        {[260, 520].map((d) => <i key={d} style={{ position: 'absolute', width: 120, height: 120, borderRadius: 120, border: '2px solid #fff', animation: `iq-wave 900ms ${d}ms ease-out both` }} />)}
        {isNew ? <Confetti ms={2000} wait={350} /> : null}
        <div style={{ display: 'flex', animation: 'iq-logo 620ms 120ms ease-out both' }}><LogoMark size={112} color="#fff" /></div>
      </div>
      <div style={{ ...word, fontSize: 19, color: '#E3DCFF', marginTop: 10, animation: 'iq-up 340ms 360ms ease-out both' }}>{isNew ? 'Welcome to INFLIQ' : 'Welcome back'}</div>
      {name ? <div style={{ ...word, fontFamily: 'DMSans_700Bold, DM Sans, sans-serif', fontSize: 32, lineHeight: '40px', marginTop: 4, padding: '0 24px', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', animation: 'iq-up 340ms 480ms ease-out both' }}>{name}</div> : null}
    </div>
  );
}
const Published = () => (
  <div aria-hidden style={layer}>
    <div style={stage}>
      <Confetti ms={1800} wait={100} />
      <div style={{ ...center, width: 112, height: 112, borderRadius: 112, background: DISC, boxShadow: '0 14px 40px rgba(95,3,255,.45)', animation: 'iq-disc 1900ms ease-out both' }}>
        <div style={{ display: 'flex', animation: 'iq-logo 420ms 240ms ease-out both' }}><Check size={54} color="#fff" strokeWidth={3.2} /></div>
      </div>
    </div>
  </div>
);
const BellDrop = () => (
  <div aria-hidden style={{ position: 'fixed', top: 14, left: '50%', width: 56, height: 56, pointerEvents: 'none', zIndex: 1999, animation: 'iq-bell 1900ms ease-out both' }}>
    {[380, 640].map((d) => <i key={d} style={{ position: 'absolute', inset: 0, borderRadius: 56, background: '#8B5CF6', animation: `iq-wave 650ms ${d}ms ease-out both` }} />)}
    <div style={{ ...center, position: 'absolute', inset: 0, borderRadius: 56, background: DISC }}><div style={{ display: 'flex', animation: 'iq-ring 800ms 380ms ease-in-out both' }}><Bell size={26} color="#fff" strokeWidth={2.3} /></div></div>
  </div>
);

/** Mounted once, above every page. */
export function MotionHost() {
  const { show, bell } = useMotion();
  const pulse = usePathname().startsWith('/pulse'); // Global Pulse keeps its own look.
  useEffect(() => { if (!show) return; const t = setTimeout(() => useMotion.setState((s) => (s.show === show ? { show: null } : s)), show.kind === 'signup' ? 2500 : 1900); return () => clearTimeout(t); }, [show]);
  useEffect(() => { if (!bell) return; const t = setTimeout(() => useMotion.setState({ bell: 0 }), 1900); return () => clearTimeout(t); }, [bell]);
  return (<>
    <MotionCss />
    {bell && !pulse ? <BellDrop key={bell} /> : null}
    {show ? (show.kind === 'published' ? <Published key={show.id} /> : <Welcome key={show.id} kind={show.kind} name={show.name} />) : null}
  </>);
}

/** A light that sweeps along the top of the page while a list refreshes. */
export const RefreshShine = ({ on }: { on: boolean }) => (on && !still() ? (
  <div aria-hidden style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 3, overflow: 'hidden', pointerEvents: 'none', zIndex: 1500 }}>
    <div style={{ width: '60vw', height: 3, background: 'linear-gradient(90deg,transparent,#5F03FF,#00B2FF,transparent)', animation: 'iq-sweep 950ms ease-in-out infinite' }} />
  </div>
) : null);

/** Plays `name` once, on the first render only, and never for later re-renders. */
export function Once({ name, delay, children }: { name: string | null; delay?: number; children: React.ReactNode }) {
  const [cls] = useState(name);
  return <div className={cls ?? undefined} style={delay ? { animationDelay: `${delay}ms` } : undefined}>{children}</div>;
}
/** Replays a pop each time `value` changes to something true, such as the send button becoming ready. */
export function PopWhen({ on, children }: { on: boolean; children: React.ReactNode }) {
  return <div className={on ? 'iq-pop' : undefined} style={{ display: 'flex' }}>{children}</div>;
}
