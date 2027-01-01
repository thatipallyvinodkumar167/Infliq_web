import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { errorMessage } from '@/api/client';
import { useTheme } from '@/theme';
import { Button, Dialog, IconButton, Spinner, T } from '@/ui';

const STAGE = 288; const OUT = 640; const MAX_ZOOM = 4;
type View2 = { zoom: number; x: number; y: number };
/** Circular crop: drag, wheel, slider or arrow keys. Exports a square JPEG (the circle is only a mask). */
export default function AvatarCropper({ file, onClose, onDone }: { file: File; onClose: () => void; onDone: (f: File) => Promise<void> }) {
  const { c } = useTheme();
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [v, setV] = useState<View2>({ zoom: 1, x: 0, y: 0 });
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null); const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file); const i = new Image(); let dead = false;
    i.onload = () => { if (!dead) setImg(i); }; i.onerror = () => { if (!dead) setError('This photo could not be read. Try a JPEG or PNG.'); };
    i.src = url;
    return () => { dead = true; URL.revokeObjectURL(url); };
  }, [file]);

  const base = img ? STAGE / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const clamp = (n: View2): View2 => {
    const zoom = Math.min(MAX_ZOOM, Math.max(1, n.zoom));
    const mx = img ? (img.naturalWidth * base * zoom - STAGE) / 2 : 0; const my = img ? (img.naturalHeight * base * zoom - STAGE) / 2 : 0;
    return { zoom, x: Math.min(mx, Math.max(-mx, n.x)), y: Math.min(my, Math.max(-my, n.y)) };
  };
  const zoomTo = (z: number) => setV((p) => { const zoom = Math.min(MAX_ZOOM, Math.max(1, z)); const k = zoom / p.zoom; return clamp({ zoom, x: p.x * k, y: p.y * k }); });
  const latest = useRef({ v, zoomTo }); latest.current = { v, zoomTo };
  useEffect(() => {
    const el = stage.current; if (!el || !img) return;
    // React's wheel listener is passive, so the dialog would scroll too.
    const wheel = (e: WheelEvent) => { e.preventDefault(); latest.current.zoomTo(latest.current.v.zoom * Math.exp(-e.deltaY / 500)); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [img]);

  const save = async () => {
    if (!img) return;
    setBusy(true); setError(null);
    try {
      const scale = base * v.zoom; const side = STAGE / scale;
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = OUT;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, OUT, OUT); ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, img.naturalWidth / 2 - v.x / scale - side / 2, img.naturalHeight / 2 - v.y / scale - side / 2, side, side, 0, 0, OUT, OUT);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
      if (!blob) throw new Error('This photo could not be prepared. Try another one.');
      await onDone(new File([blob], 'avatar.jpg', { type: 'image/jpeg' }));
    } catch (e) { setError(errorMessage(e)); setBusy(false); }
  };
  const step = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key];
    if (d) { e.preventDefault(); setV((p) => clamp({ ...p, x: p.x + d[0]!, y: p.y + d[1]! })); }
  };
  return (
    <Dialog open onClose={busy ? () => {} : onClose} title="Crop your photo" width={400}
      footer={<View style={{ flexDirection: 'row', gap: 10 }}><Button title="Cancel" variant="secondary" disabled={busy} onPress={onClose} style={{ flex: 1 }} /><Button title="Save photo" loading={busy} disabled={!img} onPress={() => void save()} style={{ flex: 1 }} /></View>}>
      <View style={{ alignItems: 'center', gap: 16 }}>
        {img ? (
          <div ref={stage} tabIndex={0} role="group" aria-label="Photo position. Use the arrow keys to move it." onKeyDown={step}
            onPointerDown={(e) => { if (busy) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX - v.x, y: e.clientY - v.y }; }}
            onPointerMove={(e) => { const d = drag.current; if (d) setV((p) => clamp({ ...p, x: e.clientX - d.x, y: e.clientY - d.y })); }}
            onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
            style={{ width: STAGE, height: STAGE, position: 'relative', overflow: 'hidden', borderRadius: 16, cursor: 'grab', touchAction: 'none', background: '#000', userSelect: 'none' }}>
            <img src={img.src} alt="" draggable={false} style={{ position: 'absolute', left: '50%', top: '50%', maxWidth: 'none', width: img.naturalWidth * base * v.zoom, height: img.naturalHeight * base * v.zoom, transform: `translate(calc(-50% + ${v.x}px), calc(-50% + ${v.y}px))` }} />
            <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', boxShadow: '0 0 0 400px rgba(8,8,20,0.55)', border: '2px solid #fff', boxSizing: 'border-box', pointerEvents: 'none' }} />
          </div>
        ) : error ? null : <View style={{ height: STAGE, justifyContent: 'center' }}><Spinner /></View>}
        {img ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, width: STAGE }}>
            <IconButton size={34} label="Zoom out" onPress={() => zoomTo(v.zoom - 0.25)} icon={<Minus size={17} color={c.text} />} />
            <input type="range" aria-label="Zoom" min={1} max={MAX_ZOOM} step={0.01} value={v.zoom} onChange={(e) => zoomTo(Number(e.target.value))} style={{ flex: 1, minWidth: 0, accentColor: c.primary }} />
            <IconButton size={34} label="Zoom in" onPress={() => zoomTo(v.zoom + 0.25)} icon={<Plus size={17} color={c.text} />} />
          </View>
        ) : null}
        {error ? <T size={14} tone="danger" align="center" role="alert">{error}</T> : <T size={13.5} tone="secondary" align="center">Drag to move. Scroll or use the slider to zoom.</T>}
      </View>
    </Dialog>
  );
}
