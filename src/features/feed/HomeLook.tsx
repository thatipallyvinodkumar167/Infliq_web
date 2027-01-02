import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from 'expo-router';
import { useTheme } from '@/theme';
import { reducedMotion } from './lib';

/*
 * The look of the home page. Everything is decoration on top of the normal layout: nothing here moves a section,
 * takes a click or holds data. All rules start with html[data-home], which is set only while the home page is open,
 * so every other page keeps its own look. The purple background and the menu are shared: see shell/Backdrop.tsx.
 */
const H = 'html[data-home]';
const POST = `${H} [role=feed] [role=article]`;
const RAIL = `${H} [role=complementary]`;
/** A 1.5px gradient outline drawn inside the element's own edge. */
const outline = 'content:"";position:absolute;inset:0;border-radius:inherit;padding:1.5px;pointer-events:none;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)';
const css = `
@keyframes iqh-turn{to{transform:rotate(360deg)}}
@keyframes iqh-pop{from{opacity:0;transform:translateY(26px) scale(.82) rotate(-3deg)}60%{opacity:1;transform:translateY(-5px) scale(1.03)}to{transform:none}}
@keyframes iqh-right{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}
@keyframes iqh-reveal{from{opacity:.15;transform:translateY(70px) scale(.94)}to{opacity:1;transform:none}}
@keyframes iqh-shine{from{transform:translateX(-130%) skewX(-18deg)}to{transform:translateX(330%) skewX(-18deg)}}


/* Stories */
${H} .iq-rail{padding-block:16px!important;margin-block:-16px}
${H} .iq-rail>*{animation:iqh-pop .62s cubic-bezier(.25,.9,.35,1) backwards}
${[1, 2, 3, 4, 5, 6, 7].map((n) => `${H} .iq-rail>:nth-child(${n + 1}){animation-delay:${n * 70}ms}`).join('\n')}
${H} .iq-rail a[href^="/stories/"],${H} .iq-rail [aria-label="Add to your story"]:first-child{transition:transform .35s cubic-bezier(.3,1.4,.5,1),box-shadow .35s!important;box-shadow:0 5px 12px -5px rgba(50,10,140,.45)}
${H} .iq-rail a[href^="/stories/"] img{transition:transform .8s cubic-bezier(.2,.8,.3,1)!important}
@media(hover:hover){
${H} .iq-rail a[href^="/stories/"]:hover{transform:translateY(-7px) scale(1.045) rotate(-1.2deg);box-shadow:0 10px 16px -6px rgba(95,3,255,.7)}
${H} .iq-rail a[href^="/stories/"]:hover img{transform:scale(1.14)}
}
/* The ring is a colour wheel turning behind the picture; the picture is clipped a little smaller so the wheel shows at the edge. */
${H} .iq-rail a[aria-label$=", new"]::before{content:"";position:absolute;left:50%;top:50%;width:200px;height:200px;margin:-100px;background:conic-gradient(#EAFF00,#5F03FF 25%,#FF4F8B 50%,#00B2FF 75%,#EAFF00);animation:iqh-turn 4.5s linear infinite;pointer-events:none}
${H} .iq-rail a[aria-label$=", new"]>:nth-child(-n+2){clip-path:inset(2.5px round 17.5px)}

/* Tabs: a glass bar with a pill that slides under the chosen one. */
${H} .iq-tabs [role=tablist]{background:var(--iq-glass);border:1px solid var(--iq-line)!important;border-radius:18px;padding:5px;margin-block:-2.5px;box-shadow:var(--iq-drop)}
${H} .iq-tabs [role=tablist]::before{content:"";position:absolute;z-index:0;top:5px;bottom:5px;left:5px;width:calc((100% - 10px)/3);border-radius:13px;background:linear-gradient(100deg,rgba(95,3,255,.17),rgba(155,98,255,.13)),var(--iq-pill);box-shadow:0 8px 22px -8px rgba(95,3,255,.5),inset 0 0 0 1px var(--iq-line);transition:transform .5s cubic-bezier(.3,1.35,.45,1)}
${H} .iq-tabs [role=tablist]:has(>:nth-child(2)[aria-selected=true])::before{transform:translateX(100%)}
${H} .iq-tabs [role=tablist]:has(>:nth-child(3)[aria-selected=true])::before{transform:translateX(200%)}
${H} .iq-tabs [role=tab]{z-index:1;flex:1 1 0%!important;height:42px!important;margin:0!important;border-color:transparent!important;border-radius:13px!important;padding-inline:6px!important}
${H} .iq-tabs [role=tab]:hover{background-color:transparent!important}
${H} .iq-tabs [role=tab]>*{transition:transform .25s}
${H} .iq-tabs [role=tab]:hover>*{transform:translateY(-1px) scale(1.04)}

/* Posts */
${POST}{background-color:var(--iq-glass)!important;border-color:var(--iq-line)!important;box-shadow:var(--iq-drop)!important;transition:transform .45s cubic-bezier(.2,.9,.3,1),box-shadow .45s}
${POST}::after{${outline};border-radius:inherit;inset:-1px;background:radial-gradient(420px circle at var(--mx,50%) var(--my,0%),#9B62FF,#FF4F8B 32%,#00B2FF 58%,transparent 76%);opacity:0;transition:opacity .4s}
@media(hover:hover){
${POST}:hover{transform:translateY(-4px);box-shadow:var(--iq-lift)!important}
${POST}:hover::after{opacity:1}
${POST} button svg,${POST} [role=button] svg{transition:transform .3s cubic-bezier(.3,1.8,.5,1)}
${POST} button:hover svg,${POST} [role=button]:hover svg{transform:scale(1.18) rotate(-6deg)}
}
${POST}:has(:fullscreen){transform:none!important}
.iq-halo{display:none}
${H} .iq-halo{display:block;position:absolute;left:-24px;top:6%;width:calc(100% + 48px);height:calc(94% + 11px);z-index:-1;opacity:.5;pointer-events:none;transition:opacity .6s}
${H} .iq-post:hover .iq-halo{opacity:.9}
@supports(animation-timeline:view()){${H} .iq-post{animation:iqh-reveal linear both;animation-timeline:view();animation-range:entry 0px entry 300px}}

/* Right side */
${RAIL}>*{animation:iqh-right .6s cubic-bezier(.2,.9,.3,1) backwards}
${RAIL}>:nth-child(2){animation-delay:90ms}
${RAIL}>:nth-child(3){animation-delay:180ms}
${RAIL}>:nth-child(4){animation-delay:270ms}
${RAIL}>:has(>[role=heading]){background-color:var(--iq-glass)!important;border-color:var(--iq-line)!important}
${RAIL}>:has(>[role=heading])>*{animation:iqh-right .5s cubic-bezier(.2,.9,.3,1) backwards;transition:transform .3s cubic-bezier(.3,1.4,.5,1)}
${[1, 2, 3, 4, 5, 6].map((n) => `${RAIL}>:has(>[role=heading])>:nth-child(${n + 1}){animation-delay:${140 + n * 65}ms}`).join('\n')}
${RAIL}>:has(>[role=heading])>:not([role=heading]):hover{transform:translateX(4px)}
${RAIL} [role=button]::after{content:"";position:absolute;top:-20%;bottom:-20%;left:0;width:32%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-130%) skewX(-18deg);pointer-events:none}
${RAIL} [role=button]{overflow:hidden;transition:transform .25s cubic-bezier(.3,1.6,.5,1),box-shadow .25s!important}
${RAIL} [role=button][style*="rgb(95, 3, 255)"]{background-image:linear-gradient(100deg,#5F03FF,#8A48FF);box-shadow:0 8px 18px -8px rgba(95,3,255,.65)}
${RAIL} [role=button]:hover{transform:scale(1.06)}
/* People without a photo get a colour of their own instead of a grey circle. */
${RAIL} div[style*="border-radius: 44px"]:has(>svg){background-image:linear-gradient(135deg,#7B2FFF,#C06BFF)}
${RAIL} div[style*="border-radius: 44px"]>svg,${RAIL} div[style*="border-radius: 44px"]>svg *{stroke:#fff!important}
${RAIL}>*>:nth-child(5n+3) div[style*="border-radius: 44px"]:has(>svg){background-image:linear-gradient(135deg,#FF4F64,#FF9363)}
${RAIL}>*>:nth-child(5n+4) div[style*="border-radius: 44px"]:has(>svg){background-image:linear-gradient(135deg,#0083FF,#00C2FF)}
${RAIL}>*>:nth-child(5n+5) div[style*="border-radius: 44px"]:has(>svg){background-image:linear-gradient(135deg,#00A37A,#3ED598)}
${RAIL}>*>:nth-child(5n+6) div[style*="border-radius: 44px"]:has(>svg){background-image:linear-gradient(135deg,#E0218A,#FF7AC6)}
${RAIL} [role=button]:hover::after{animation:iqh-shine .9s ease-out}
@media(max-width:767px){${H} .iq-halo{left:-10px;width:calc(100% + 20px)}}
@media(prefers-reduced-motion:reduce){${H} .iq-post{animation:none!important}}
${['.iq-post', '.iq-rail *', '.iq-rail *::before', '[role=complementary] *', '[role=complementary] *::after'].map((s) => `html[data-home-still] ${s}`).join(',')}{animation:none!important}
`;

/**
 * A soft glow behind a card in the colours of its own picture. The picture already on the page is drawn into a
 * 16-pixel canvas that the browser stretches, so there is no extra download and no blur to compute while scrolling.
 */
export function Halo({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null); const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const paint = (img: EventTarget | null) => {
      const g = canvas.current?.getContext('2d');
      if (!g || !(img instanceof HTMLImageElement) || !img.naturalWidth || img.clientWidth < 200) return;
      // A clear edge around the colours fades out smoothly when stretched.
      g.clearRect(0, 0, 16, 16); g.drawImage(img, 1, 1, 14, 14);
    };
    const loaded = (e: Event) => paint(e.target);
    el.addEventListener('load', loaded, true);
    for (const img of el.querySelectorAll('img')) if (img.complete) paint(img);
    return () => el.removeEventListener('load', loaded, true);
  }, []);
  return <div ref={box} className="iq-post" style={{ position: 'relative', zIndex: 0 }}><canvas ref={canvas} className="iq-halo" width={16} height={16} aria-hidden />{children}</div>;
}

/** The page's styles. Mounted by the home page. */
export function HomeLook() {
  const home = usePathname() === '/'; const { isDark } = useTheme(); 
  useLayoutEffect(() => {
    if (!home) return;
    const d = document.documentElement.dataset; d.home = isDark ? 'dark' : 'light';
    if (reducedMotion()) d.homeStill = '';
    return () => { delete d.home; delete d.homeStill; };
  }, [home, isDark]);
  // The coloured edge of a card follows the pointer. At most one update per frame.
  useEffect(() => {
    if (!home || reducedMotion() || !matchMedia('(hover: hover)').matches) return;
    let x = 0, y = 0, raf = 0, over: Element | null = null;
    const step = () => {
      raf = 0; const card = over?.closest<HTMLElement>('[role=feed] [role=article]'); if (!card) return;
      const r = card.getBoundingClientRect(); card.style.setProperty('--mx', `${Math.round(x - r.left)}px`); card.style.setProperty('--my', `${Math.round(y - r.top)}px`);
    };
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; over = e.target as Element; if (!raf) raf = requestAnimationFrame(step); };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, [home]);
  return <style href="iq-home" precedence="default">{css}</style>;
}
