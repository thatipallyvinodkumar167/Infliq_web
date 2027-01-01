import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react-native';
import { accents, gradients, useTheme } from '@/theme';
import { IconButton } from '@/ui';
import { LAKES, LAND, POLE, type Ring } from './land';
import type { Place } from './geo';

const RAD = Math.PI / 180;
const MIN = 1, MAX = 7;
const START = { lat: 18, lng: 62 };

// ---------- geometry, prepared once ----------
const unit = (lng: number, lat: number): [number, number, number] => [Math.cos(lat * RAD) * Math.sin(lng * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lng * RAD)];
const inside = (r: Ring, lng: number, lat: number) => {
  let on = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) on = !on;
  }
  return on;
};
const contains = (r: Ring, lng: number, lat: number) => inside(r, lng, lat) || inside(r, lng + 360, lat);
const POLE_CAP: Ring = [...POLE, [180, -78.5], [180, -91], [-180, -91]];
type Shape = { v: Float32Array; n: number; box: Ring };
/** Unit vectors every 4 degrees or less, so straight segments follow the curve of the sphere. */
function shape(r: Ring, box = r): Shape {
  const v: number[] = [];
  r.forEach(([x0, y0], i) => {
    const [x1raw, y1] = r[(i + 1) % r.length];
    const x1 = x1raw - x0 > 180 ? x1raw - 360 : x1raw - x0 < -180 ? x1raw + 360 : x1raw;
    const steps = Math.max(1, Math.ceil(Math.hypot((x1 - x0) * Math.cos(((y0 + y1) / 2) * RAD), y1 - y0) / 4));
    for (let s = 0; s < steps; s++) v.push(...unit(x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps));
  });
  return { v: new Float32Array(v), n: v.length / 3, box };
}
const SHAPES = [...LAND.map((r) => shape(r)), shape(POLE, POLE_CAP)];
const WATERS = LAKES.map((r) => shape(r));
const DOTS = (() => {
  const v: number[] = []; const STEP = 1.75;
  const boxes = LAND.map((r) => ({ r, x0: Math.min(...r.map((p) => p[0])), x1: Math.max(...r.map((p) => p[0])), y0: Math.min(...r.map((p) => p[1])), y1: Math.max(...r.map((p) => p[1])) }));
  for (let lat = -84; lat < 84; lat += STEP) {
    const n = Math.max(1, Math.round((360 * Math.cos(lat * RAD)) / STEP));
    for (let i = 0; i < n; i++) {
      const lng = -180 + (360 * i) / n;
      const land = lat < -62 ? inside(POLE_CAP, lng, lat) : boxes.some((b) => lat >= b.y0 && lat <= b.y1 && ((lng >= b.x0 && lng <= b.x1) || lng + 360 <= b.x1) && contains(b.r, lng, lat));
      if (land && !LAKES.some((r) => inside(r, lng, lat))) v.push(...unit(lng, lat));
    }
  }
  return new Float32Array(v);
})();
const GRID = (() => {
  const lines: Float32Array[] = [];
  const line = (f: (t: number) => [number, number, number]) => { const a: number[] = []; for (let t = 0; t <= 60; t++) a.push(...f(t / 60)); lines.push(new Float32Array(a)); };
  for (let lng = -180; lng < 180; lng += 30) line((t) => unit(lng, -80 + 160 * t));
  for (let lat = -60; lat <= 60; lat += 30) line((t) => unit(-180 + 360 * t, lat));
  return lines;
})();

const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export type GlobeFocus = { lat: number; lng: number; zoom: number; key: string };
type Props = { places: Place[]; focus: GlobeFocus | null; selected: string | null; onSelect: (key: string | null) => void; onReset?: () => void; height: number; pin?: { name: string; lat: number; lng: number } | null; renderCard?: (p: Place) => React.ReactNode };

/** Interactive orthographic globe on one canvas. The frame loop runs only while something moves and the canvas is on screen. `pin` marks a chosen city that has no content yet. */
export default function Globe({ places, focus, selected, onSelect, onReset, height, pin = null, renderCard }: Props) {
  const { c, isDark } = useTheme();
  const wrapRef = useRef<any>(null); const canvasRef = useRef<HTMLCanvasElement>(null); const cardRef = useRef<any>(null);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const shown = places.find((p) => p.key === (hover ?? selected)) ?? null;
  const live = useRef({ places, selected, hover, paused, isDark, pin, onSelect, shown });
  live.current = { places, selected, hover, paused, isDark, pin, onSelect, shown };
  const engine = useRef<{ wake: () => void; fly: (lat: number, lng: number, zoom: number) => void; zoom: (k: number) => void; reset: () => void } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current!; const box = wrapRef.current as HTMLElement; const g = canvas.getContext('2d')!;
    let W = 0, H = 0, raf = 0, last = 0, visible = true, lat = START.lat, lng = START.lng, zoom = MIN, vx = 0, vy = 0, idleAt = 0;
    let fly: null | { t0: number; ms: number; from: number[]; to: number[] } = null;
    const pointers = new Map<number, { x: number; y: number }>(); let moved = 0; let pinch = 0; let lastMove = 0;
    let spots: { key: string; x: number; y: number; r: number }[] = [];
    const images = new Map<string, HTMLImageElement>();
    const image = (src: string) => {
      let im = images.get(src);
      if (!im) { im = new Image(); im.decoding = 'async'; im.onload = () => wake(); im.src = src; images.set(src, im); }
      return im.complete && im.naturalWidth ? im : null;
    };
    const radius = () => Math.min(W, H) * 0.43 * zoom;

    const draw = (now: number) => {
      const s = live.current; const R = radius(); const cx = W / 2, cy = H / 2; const dpr = Math.min(2, devicePixelRatio || 1);
      const sl = Math.sin(lng * RAD), cl = Math.cos(lng * RAD), sp = Math.sin(lat * RAD), cp = Math.cos(lat * RAD);
      // Rotated coordinates: x right, y up, z towards the viewer.
      const X = (a: Float32Array, i: number) => a[i] * cl - a[i + 2] * sl;
      const D = (a: Float32Array, i: number) => a[i] * sl + a[i + 2] * cl;
      const Y = (a: Float32Array, i: number, d: number) => a[i + 1] * cp - d * sp;
      const Z = (a: Float32Array, i: number, d: number) => a[i + 1] * sp + d * cp;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);

      const orbit = (rx: number, ry: number, rot: number, from: number, to: number) => { g.beginPath(); g.ellipse(cx, cy, R * rx, R * ry, rot, from, to); g.stroke(); };
      g.lineWidth = 1; g.strokeStyle = rgba(gradients.violet[1], s.isDark ? 0.32 : 0.3);
      if (zoom < 1.4) { orbit(1.13, 0.4, -0.42, Math.PI, Math.PI * 2); orbit(1.1, 0.62, 0.7, Math.PI, Math.PI * 2); }

      let gr = g.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.16);
      gr.addColorStop(0, rgba(gradients.violet[0], s.isDark ? 0.6 : 0.38)); gr.addColorStop(0.45, rgba(gradients.violet[1], s.isDark ? 0.18 : 0.13)); gr.addColorStop(1, rgba(gradients.violet[1], 0));
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 1.16, 0, 7); g.fill();

      gr = g.createRadialGradient(cx - R * 0.38, cy - R * 0.42, R * 0.05, cx, cy, R);
      gr.addColorStop(0, '#2B49D8'); gr.addColorStop(0.45, gradients.brand[0]); gr.addColorStop(1, '#060A3C');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();

      g.strokeStyle = 'rgba(255,255,255,0.075)'; g.beginPath();
      for (const l of GRID) { let pen = false; for (let i = 0; i < l.length; i += 3) { const d = D(l, i); if (Z(l, i, d) > 0) { const x = cx + X(l, i) * R, y = cy - Y(l, i, d) * R; if (pen) g.lineTo(x, y); else g.moveTo(x, y); pen = true; } else pen = false; } }
      g.stroke();

      const antiLat = -lat, antiLng = wrap(lng + 180);
      // Hidden points slide to the rim. If a shape covers the far pole of the view, the rim itself is added to turn the fill inside out.
      const trace = (sh: Shape) => {
        let any = false;
        for (let i = 0; i < sh.n && !any; i++) { const k = i * 3; if (Z(sh.v, k, D(sh.v, k)) > 0) any = true; }
        if (!any) return false;
        for (let i = 0; i < sh.n; i++) {
          const k = i * 3, d = D(sh.v, k); let x = X(sh.v, k), y = Y(sh.v, k, d);
          if (Z(sh.v, k, d) < 0) { const m = Math.hypot(x, y) || 1; x /= m; y /= m; }
          if (i) g.lineTo(cx + x * R, cy - y * R); else g.moveTo(cx + x * R, cy - y * R);
        }
        g.closePath();
        if (contains(sh.box, antiLng, antiLat)) { g.moveTo(cx + R, cy); g.arc(cx, cy, R, 0, Math.PI * 2); }
        return true;
      };
      gr = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); gr.addColorStop(0, 'rgba(150,120,255,0.62)'); gr.addColorStop(1, 'rgba(93,37,180,0.5)');
      g.fillStyle = gr;
      for (const sh of SHAPES) { g.beginPath(); if (trace(sh)) g.fill('evenodd'); }
      g.fillStyle = 'rgba(16,24,120,0.9)'; for (const sh of WATERS) { g.beginPath(); if (trace(sh)) g.fill('evenodd'); }

      g.strokeStyle = 'rgba(214,201,255,0.62)'; g.lineWidth = Math.min(1.6, 0.8 + zoom * 0.15); g.lineJoin = 'round'; g.beginPath();
      for (const set of [SHAPES, WATERS]) for (const sh of set) {
        let pen = false;
        for (let i = 0; i <= sh.n; i++) { const k = (i % sh.n) * 3, d = D(sh.v, k); if (Z(sh.v, k, d) > 0) { const x = cx + X(sh.v, k) * R, y = cy - Y(sh.v, k, d) * R; if (pen) g.lineTo(x, y); else g.moveTo(x, y); pen = true; } else pen = false; }
      }
      g.stroke();

      const size = Math.max(1, (R / 300) * 1.7);
      for (const [lo, hi, a] of [[0.04, 0.4, 0.22], [0.4, 0.75, 0.42], [0.75, 1.01, 0.62]]) {
        g.fillStyle = `rgba(226,217,255,${a})`;
        for (let i = 0; i < DOTS.length; i += 3) { const d = D(DOTS, i), z = Z(DOTS, i, d); if (z > lo && z <= hi) { const x = cx + X(DOTS, i) * R, y = cy - Y(DOTS, i, d) * R; if (x > -4 && y > -4 && x < W + 4 && y < H + 4) g.fillRect(x - size / 2, y - size / 2, size, size); } }
      }

      gr = g.createRadialGradient(cx - R * 0.34, cy - R * 0.38, R * 0.3, cx - R * 0.12, cy - R * 0.14, R * 1.24);
      gr.addColorStop(0, 'rgba(4,6,40,0)'); gr.addColorStop(0.62, 'rgba(4,6,40,0.12)'); gr.addColorStop(1, 'rgba(4,6,40,0.72)');
      g.fillStyle = gr; g.fillRect(cx - R, cy - R, R * 2, R * 2);
      g.restore();
      g.strokeStyle = 'rgba(190,170,255,0.5)'; g.lineWidth = 1.25; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
      g.strokeStyle = rgba(gradients.violet[1], 0.45); g.lineWidth = 1;
      if (zoom < 1.4) { orbit(1.13, 0.4, -0.42, 0, Math.PI); orbit(1.1, 0.62, 0.7, 0, Math.PI); }

      // ---------- markers ----------
      spots = []; let card: { x: number; y: number } | null = null;
      const vis = s.places.map((p) => { const u = new Float32Array(unit(p.lng, p.lat)); const d = D(u, 0); return { p, z: Z(u, 0, d), x: cx + X(u, 0) * R, y: cy - Y(u, 0, d) * R }; })
        .filter((m) => m.z > 0.06 && m.x > -20 && m.y > -20 && m.x < W + 20 && m.y < H + 20).sort((a, b) => Number(a.p.key === s.shown?.key) - Number(b.p.key === s.shown?.key) || a.z - b.z);
      for (const { p, x, y, z } of vis) {
        const on = p.key === s.shown?.key; const col = p.events ? accents.lime : '#C9B5FF'; const a = Math.min(1, z * 2.4);
        g.globalAlpha = a;
        const t = s.paused || reduced ? 0.45 : (now / 2200 + (p.lat + p.lng) / 50) % 1; const pr = 8 + Math.abs(t) * 20;
        g.strokeStyle = col; g.lineWidth = 1.4; g.globalAlpha = a * (1 - Math.abs(t)) * 0.75; g.beginPath(); g.arc(x, y, pr, 0, 7); g.stroke(); g.globalAlpha = a;
        gr = g.createRadialGradient(x, y, 0, x, y, on ? 34 : 24); gr.addColorStop(0, rgba(col, 0.6)); gr.addColorStop(1, rgba(col, 0));
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, on ? 34 : 24, 0, 7); g.fill();
        const src = p.items.find((i) => i.image)?.image; const im = src ? image(src) : null; let r = 7;
        if (im) {
          const w = on ? 50 : 40; r = w / 2; const x0 = x - r, y0 = y - r;
          const ring = g.createLinearGradient(x0, y0, x0 + w, y0 + w); ring.addColorStop(0, gradients.ring[0]); ring.addColorStop(1, gradients.ring[1]);
          g.fillStyle = ring; g.beginPath(); g.roundRect(x0, y0, w, w, 13); g.fill();
          g.save(); g.beginPath(); g.roundRect(x0 + 2.5, y0 + 2.5, w - 5, w - 5, 11); g.clip();
          const k = Math.max((w - 5) / im.naturalWidth, (w - 5) / im.naturalHeight); g.drawImage(im, x - (im.naturalWidth * k) / 2, y - (im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); g.restore();
        } else {
          g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, on ? 8.5 : 7, 0, 7); g.fill(); g.fillStyle = p.events ? '#A9C400' : gradients.violet[0]; g.beginPath(); g.arc(x, y, on ? 5.5 : 4.5, 0, 7); g.fill();
        }
        if (p.items.length > 1) {
          const bx = x + r, by = y - r + (im ? 2 : 0); g.fillStyle = gradients.violet[0]; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, by, 9, 0, 7); g.fill(); g.stroke();
          g.fillStyle = '#fff'; g.font = '700 10px DMSans_700Bold, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.items.length > 9 ? '9+' : String(p.items.length), bx, by + 0.5);
        }
        if (!on && (zoom > 1.5 || vis.length <= 14)) {
          g.font = '600 11px DMSans_600SemiBold, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(p.name).width + 14;
          g.fillStyle = 'rgba(8,10,40,0.78)'; g.beginPath(); g.roundRect(x - tw / 2, y + r + 5, tw, 19, 9.5); g.fill(); g.fillStyle = '#fff'; g.fillText(p.name, x, y + r + 15);
        }
        g.globalAlpha = 1; spots.push({ key: p.key, x, y, r: Math.max(18, r + 4) });
        if (on) card = { x, y: y - r };
      }
      if (s.pin) {
        const u = new Float32Array(unit(s.pin.lng, s.pin.lat)), d = D(u, 0);
        if (Z(u, 0, d) > 0.06) {
          const x = cx + X(u, 0) * R, y = cy - Y(u, 0, d) * R;
          g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
          g.font = '600 12px DMSans_600SemiBold, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(s.pin.name).width + 18;
          g.fillStyle = 'rgba(8,10,40,0.78)'; g.beginPath(); g.roundRect(x - tw / 2, y + 16, tw, 23, 11.5); g.fill(); g.fillStyle = '#fff'; g.fillText(s.pin.name, x, y + 28);
        }
      }
      const el = cardRef.current as HTMLElement | null;
      if (el) {
        const at = card as { x: number; y: number } | null;
        el.style.visibility = at ? 'visible' : 'hidden';
        if (at) { const w = el.offsetWidth, h = el.offsetHeight; const above = at.y - h - 14 > 4; el.style.transform = `translate(${Math.round(Math.max(8, Math.min(W - w - 8, at.x - w / 2)))}px, ${Math.round(above ? at.y - h - 14 : Math.min(H - h - 8, at.y + 62))}px)`; }
      }
    };

    const frame = (now: number) => {
      raf = 0; const dt = Math.min(50, now - last || 16); last = now; const s = live.current; let more = false;
      if (fly) {
        const t = Math.min(1, (now - fly.t0) / fly.ms), k = ease(t); const [a, b, z] = fly.from, [a1, b1, z1] = fly.to;
        // Pulls back a little in the middle of long flights.
        const dip = Math.sin(Math.PI * t) * Math.min(1, Math.hypot(a1 - a, wrap(b1 - b)) / 90) * 0.35;
        lat = a + (a1 - a) * k; lng = b + wrap(b1 - b) * k; zoom = Math.max(MIN, (z + (z1 - z) * k) * (1 - dip)); more = true; if (t >= 1) { fly = null; idleAt = now + 6000; }
      } else if (!pointers.size) {
        if (Math.abs(vx) + Math.abs(vy) > 0.002) { lng -= vx * dt; lat = Math.max(-85, Math.min(85, lat + vy * dt)); const f = Math.pow(0.9958, dt); vx *= f; vy *= f; more = true; }
        else if (!s.paused && !reduced && !s.selected && !s.hover && !s.pin && now > idleAt) { lng += (dt / 1000) * (3.4 / zoom); more = true; }
        else if (!s.paused && !reduced && (now <= idleAt)) more = true;
      }
      draw(now);
      if (!s.paused && !reduced && s.places.length) more = true;
      if (more && visible) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const touch = () => { fly = null; idleAt = performance.now() + 4000; wake(); };
    const setZoom = (z: number) => { zoom = Math.max(MIN, Math.min(MAX, z)); };
    engine.current = {
      wake,
      fly: (la, ln, z) => { vx = vy = 0; if (reduced) { lat = la; lng = ln; zoom = z; } else fly = { t0: performance.now(), ms: Math.min(1700, 700 + Math.hypot(la - lat, wrap(ln - lng)) * 9), from: [lat, wrap(lng), zoom], to: [la, ln, z] }; wake(); },
      zoom: (k) => { const z = Math.max(MIN, Math.min(MAX, zoom * k)); if (reduced) { zoom = z; wake(); } else { fly = { t0: performance.now(), ms: 320, from: [lat, lng, zoom], to: [lat, lng, z] }; wake(); } },
      reset: () => engine.current!.fly(START.lat, lng, MIN),
    };

    const at = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const pick = (p: { x: number; y: number }) => [...spots].reverse().find((m) => Math.hypot(m.x - p.x, m.y - p.y) <= m.r)?.key ?? null;
    const down = (e: PointerEvent) => {
      if (e.button) return;
      const p = at(e); if (!pointers.size) { moved = 0; if (Math.hypot(p.x - W / 2, p.y - H / 2) > radius() * 1.05 && !pick(p)) return; }
      pointers.set(e.pointerId, p); canvas.setPointerCapture(e.pointerId); vx = vy = 0; pinch = 0; lastMove = performance.now(); canvas.style.cursor = 'grabbing'; touch();
    };
    const move = (e: PointerEvent) => {
      const p = at(e); const prev = pointers.get(e.pointerId);
      if (!prev) { if (e.pointerType === 'mouse') { const k = pick(p); canvas.style.cursor = k ? 'pointer' : 'grab'; if (k !== live.current.hover) setHover(k); } return; }
      pointers.set(e.pointerId, p);
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) setZoom((zoom * d) / pinch); pinch = d; moved = 99; touch(); return; }
      const now = performance.now(), dt = Math.max(1, now - lastMove); lastMove = now; const k = 1 / (radius() * RAD); const dx = (p.x - prev.x) * k, dy = (p.y - prev.y) * k;
      moved += Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y); lng -= dx; lat = Math.max(-85, Math.min(85, lat + dy));
      vx = vx * 0.6 + (dx / dt) * 0.4; vy = vy * 0.6 + (dy / dt) * 0.4; touch();
    };
    const up = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      pinch = 0; canvas.style.cursor = 'grab'; if (performance.now() - lastMove > 90 || reduced) vx = vy = 0;
      if (moved < 6 && e.type === 'pointerup') { vx = vy = 0; const k = pick(at(e)); if (k || live.current.selected) live.current.onSelect(k); }
      wake();
    };
    const leave = () => { if (live.current.hover) setHover(null); };
    const wheel = (e: WheelEvent) => {
      const p = at(e); if (Math.hypot(p.x - W / 2, p.y - H / 2) > radius()) return;
      // At either end of the range, or while the page is scrolled down, the wheel keeps scrolling the page.
      if (!e.ctrlKey && ((e.deltaY > 0 && zoom <= MIN) || (e.deltaY < 0 && (zoom >= MAX || (zoom <= MIN && window.scrollY > 0))))) return;
      e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))); touch();
    };
    const key = (e: KeyboardEvent) => {
      const step = 12 / zoom; const k = e.key;
      if (k === 'ArrowLeft') lng -= step; else if (k === 'ArrowRight') lng += step; else if (k === 'ArrowUp') lat = Math.min(85, lat + step); else if (k === 'ArrowDown') lat = Math.max(-85, lat - step);
      else if (k === '+' || k === '=') setZoom(zoom * 1.3); else if (k === '-') setZoom(zoom / 1.3); else if (k === 'Escape') live.current.onSelect(null); else return;
      e.preventDefault(); touch();
    };
    const fit = () => { W = box.clientWidth; H = box.clientHeight; const dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = `${W}px`; canvas.style.height = `${H}px`; if (W && H) draw(performance.now()); wake(); };
    const ro = new ResizeObserver(fit); ro.observe(box);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } }); io.observe(box);
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('wheel', wheel, { passive: false }); canvas.addEventListener('keydown', key);
    return () => { cancelAnimationFrame(raf); raf = -1; visible = false; ro.disconnect(); io.disconnect(); engine.current = null; for (const im of images.values()) im.onload = null; canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('keydown', key); };
  }, [reduced]);

  useEffect(() => { engine.current?.wake(); }, [places, selected, hover, paused, isDark, pin]);
  const focusKey = focus?.key;
  useEffect(() => { if (focus) engine.current?.fly(focus.lat, focus.lng, focus.zoom); }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctl = { bg: c.card, size: 40 } as const;
  return (
    <View ref={wrapRef} style={{ height, width: '100%', position: 'relative', overflow: 'hidden' }}>
      {React.createElement('canvas', { ref: canvasRef, tabIndex: 0, role: 'application', 'aria-label': `Globe with ${places.length} active places. Arrow keys turn it, plus and minus zoom. The same places are listed next to it.`, style: { position: 'absolute', left: 0, top: 0, touchAction: 'pan-y', cursor: 'grab', borderRadius: 24 } })}
      {shown && renderCard ? <View ref={cardRef} style={{ position: 'absolute', left: 0, top: 0, width: 250, visibility: 'hidden', pointerEvents: hover ? 'none' : 'auto' } as any}>{renderCard(shown)}</View> : null}
      <View style={{ position: 'absolute', right: 8, bottom: 12, gap: 8 }}>
        {!reduced && <IconButton {...ctl} label={paused ? 'Resume rotation' : 'Pause rotation'} onPress={() => setPaused(!paused)} icon={paused ? <Play size={17} color={c.primaryText} /> : <Pause size={17} color={c.primaryText} />} style={{ borderWidth: 1, borderColor: c.hairline }} />}
        <IconButton {...ctl} label="Show the full globe" onPress={() => { onReset?.(); onSelect(null); engine.current?.reset(); }} icon={<RotateCcw size={17} color={c.text} />} style={{ borderWidth: 1, borderColor: c.hairline }} />
        <View style={{ borderRadius: 40, backgroundColor: c.card, borderWidth: 1, borderColor: c.hairline }}>
          <IconButton size={40} label="Zoom in" onPress={() => engine.current?.zoom(1.5)} icon={<Plus size={18} color={c.text} />} />
          <IconButton size={40} label="Zoom out" onPress={() => engine.current?.zoom(1 / 1.5)} icon={<Minus size={18} color={c.text} />} />
        </View>
      </View>
    </View>
  );
}
