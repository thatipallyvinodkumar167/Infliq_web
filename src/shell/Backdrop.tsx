import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { useTheme } from '@/theme';
import { reducedMotion } from '@/features/feed/lib';

/*
 * The one background behind every page, and the look of the menu. The colour is the logo's purple and nothing else.
 * To change it for the whole site, change --iq-base (the tint) and --iq-light (the glow) below.
 */
const G = 'html[data-glow]';
const NAV = `${G} [role=navigation][aria-label=Main]`;
/** The logo's own purples, and nothing else. */
const flow = 'linear-gradient(100deg,#5F03FF,#7D33FF 30%,#9B62FF 50%,#7D33FF 70%,#5F03FF)';
/** Two lengths of the same colours side by side, so sliding by half its width loops without a seam. */
const strip = `content:"";position:absolute;z-index:-1;left:0;top:0;width:400%;height:100%;background:${flow};background-size:50% 100%;pointer-events:none`;

const css = `
@keyframes iqh-a{0%{transform:translate3d(-6%,-4%,0) scale(1)}50%{transform:translate3d(14%,10%,0) scale(1.18)}100%{transform:translate3d(-6%,-4%,0) scale(1)}}
@keyframes iqh-b{0%{transform:translate3d(6%,0,0) scale(1.1)}50%{transform:translate3d(-16%,-12%,0) scale(.92)}100%{transform:translate3d(6%,0,0) scale(1.1)}}
@keyframes iqh-c{0%{transform:translate3d(0,8%,0) scale(.95)}50%{transform:translate3d(10%,-14%,0) scale(1.2)}100%{transform:translate3d(0,8%,0) scale(.95)}}
@keyframes iqh-flow{to{transform:translate3d(-50%,0,0)}}
@keyframes iqh-left{from{opacity:0;transform:translateX(-22px)}to{opacity:1;transform:none}}
@keyframes iqh-beat{0%,60%,100%{transform:none}68%{transform:scale(1.22)}76%{transform:scale(.94)}84%{transform:scale(1.1)}}
@keyframes iqh-ring{0%,100%{transform:none}20%{transform:rotate(14deg)}40%{transform:rotate(-12deg)}60%{transform:rotate(8deg)}80%{transform:rotate(-5deg)}}
@keyframes iqh-twinkle{0%,100%{opacity:0;transform:scale(.7)}50%{opacity:1;transform:none}}
@keyframes iqh-shine{from{transform:translateX(-130%) skewX(-18deg)}to{transform:translateX(330%) skewX(-18deg)}}

${G}{--iq-base:#F8F5FF;--iq-bar:rgba(248,245,255,.4);--iq-light:rgba(95,3,255,.13);--iq-glass:rgba(255,255,255,.86);--iq-side:rgba(255,255,255,.62);--iq-line:rgba(95,3,255,.10);--iq-drop:0 1px 2px rgba(40,10,110,.05),0 14px 40px -14px rgba(70,20,170,.20);--iq-lift:0 2px 4px rgba(40,10,110,.06),0 30px 70px -20px rgba(85,20,220,.42);--iq-pill:#fff}
${G}[data-glow=dark]{--iq-base:#0D0A1C;--iq-bar:rgba(13,10,28,.4);--iq-light:rgba(123,47,255,.24);--iq-glass:rgba(19,23,42,.84);--iq-side:rgba(11,13,24,.58);--iq-line:rgba(169,139,255,.16);--iq-drop:0 18px 46px -18px rgba(0,0,0,.75);--iq-lift:0 30px 80px -20px rgba(110,45,255,.60);--iq-pill:#2A1F5C}

/* One background for every page: a pale tint of the logo's purple with three soft purple lights that drift, and one under the pointer. */
.iq-aurora{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background:var(--iq-base)}
.iq-aurora i{position:absolute;border-radius:50%;will-change:transform;background:radial-gradient(closest-side,var(--iq-light),transparent)}
.iq-aurora i:nth-child(1){width:62vw;height:62vw;left:-16vw;top:-26vw;animation:iqh-a 26s ease-in-out infinite}
.iq-aurora i:nth-child(2){width:54vw;height:54vw;right:-14vw;top:-12vw;animation:iqh-b 32s ease-in-out infinite}
.iq-aurora i:nth-child(3){width:58vw;height:58vw;left:24vw;bottom:-36vw;animation:iqh-c 29s ease-in-out infinite}
.iq-aurora b{position:absolute;left:-260px;top:-260px;width:520px;height:520px;border-radius:50%;background:radial-gradient(closest-side,var(--iq-light),transparent);opacity:0;transition:opacity .5s;will-change:transform}
${G} body{background-color:var(--iq-base)!important}

/* Side menu */
${NAV}{background-color:var(--iq-side)!important;border-color:var(--iq-line)!important}
${NAV}>a[aria-label="INFLIQ home"]{position:relative;z-index:0}
${NAV}>a[aria-label="INFLIQ home"]::before{content:"";position:absolute;z-index:-1;left:-13px;top:50%;width:58px;height:58px;margin-top:-29px;border-radius:50%;background:radial-gradient(closest-side,rgba(139,92,246,.5),rgba(139,92,246,0));animation:iqh-twinkle 3.6s ease-in-out infinite;pointer-events:none}
${NAV}>a[aria-label="INFLIQ home"] svg:first-child{transition:transform .6s cubic-bezier(.3,1.6,.5,1)}
${NAV}>a[aria-label="INFLIQ home"]:hover svg:first-child{transform:rotate(-16deg) scale(1.12)}
@media(min-width:768px){
${NAV} a[role=link]{transition:background-color .2s,transform .25s cubic-bezier(.3,1.5,.5,1)!important}
${NAV} a[role=link]:hover{transform:translateX(5px)}
${NAV} a[role=link] svg{transition:transform .35s cubic-bezier(.3,1.7,.5,1)}
${NAV} a[role=link]:hover svg{transform:scale(1.16) rotate(-5deg)}
${NAV} a[href="/notifications"]:hover svg{animation:iqh-ring .7s ease-in-out}
${NAV} a[aria-current=page]{background:linear-gradient(95deg,rgba(95,3,255,.20),rgba(155,98,255,.10))!important;box-shadow:inset 0 0 0 1px var(--iq-line)}
${NAV} a[href="/notifications"] svg+div{animation:iqh-beat 3.4s ease-in-out infinite}
${NAV}>[aria-label=Create]{box-shadow:0 10px 28px -8px rgba(111,20,255,.65);overflow:hidden;transition:transform .25s cubic-bezier(.3,1.6,.5,1),box-shadow .25s!important}
${NAV}>[aria-label=Create]::before{${strip};animation:iqh-flow 7s linear infinite}
${NAV}>[aria-label=Create]:hover{transform:translateY(-2px) scale(1.025);box-shadow:0 16px 38px -8px rgba(111,20,255,.8)}
${NAV}>[aria-label=Create]:hover svg{transform:rotate(90deg)}
${NAV}>[aria-label=Create] svg{transition:transform .4s cubic-bezier(.3,1.6,.5,1)}
}
${NAV}>[aria-label=Create]::after{content:"";position:absolute;top:-20%;bottom:-20%;left:0;width:32%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-130%) skewX(-18deg);pointer-events:none}
@media(min-width:768px){${NAV}>[aria-label=Create]::after{animation:iqh-shine 4.8s ease-in-out 1.5s infinite}}
@media(max-width:767px){${NAV}>[aria-label=Create]::after{display:none}}
@media(max-width:767px){${NAV} [aria-label=Create]>div{overflow:hidden;box-shadow:0 6px 18px -4px rgba(111,20,255,.7)}
${NAV} [aria-label=Create]>div::before{${strip};animation:iqh-flow 6s linear infinite}}

${G} div:has(>[aria-label=Menu]){background-color:var(--iq-side)!important;-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);border-color:var(--iq-line)!important}

@media(max-width:767px){${NAV}{background-color:var(--iq-glass)!important;-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5)}}
@media(prefers-reduced-motion:reduce){.iq-aurora *{animation:none!important}}
${['.iq-aurora *', '[role=navigation] *', '[role=navigation] *::before', '[role=navigation] *::after'].map((s) => `html[data-glow-still] ${s}`).join(',')}{animation:none!important}
`;

/** For bars that stay on screen while the page scrolls under them. */
export const barStyle = { backgroundColor: 'var(--iq-bar)', backdropFilter: 'blur(26px)', WebkitBackdropFilter: 'blur(26px)' } as any;

export function Backdrop() {
  const { isDark } = useTheme(); const light = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const d = document.documentElement.dataset; d.glow = isDark ? 'dark' : 'light';
    if (reducedMotion()) d.glowStill = '';
    return () => { delete d.glow; delete d.glowStill; };
  }, [isDark]);
  // The light trails the pointer; it stops updating once it has caught up.
  useEffect(() => {
    if (reducedMotion() || !matchMedia('(hover: hover)').matches) return;
    let x = 0, y = 0, lx = 0, ly = 0, raf = 0;
    const step = () => {
      lx += (x - lx) * 0.12; ly += (y - ly) * 0.12;
      if (light.current) light.current.style.transform = `translate3d(${lx.toFixed(1)}px,${ly.toFixed(1)}px,0)`;
      raf = Math.abs(x - lx) + Math.abs(y - ly) > 0.5 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => {
      if (light.current && !light.current.style.opacity) { lx = e.clientX; ly = e.clientY; light.current.style.opacity = '1'; }
      x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(step);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
  return (<>
    <style href="iq-glow" precedence="default">{css}</style>
    <div className="iq-aurora" aria-hidden><i /><i /><i /><b ref={light} /></div>
  </>);
}
