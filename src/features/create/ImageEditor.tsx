import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { RotateCw } from 'lucide-react-native';
import { errorMessage } from '@/api/client';
import { useLayout, useTheme } from '@/theme';
import { Button, Chip, Dialog, Spinner, T, Tabs, Tap } from '@/ui';
import { cropOf, decode, FILTERS, NO_EDIT, render, type Edit, type FilterKey, type Ratio } from './imageEdit';
import { Slider } from './parts';

const RATIOS: { key: Ratio; label: string }[] = [{ key: 'original', label: 'Original' }, { key: '1:1', label: '1:1' }, { key: '4:5', label: '4:5' }, { key: '16:9', label: '16:9' }];
const pct = (v: number) => `${v >= 1 ? '+' : ''}${Math.round((v - 1) * 100)}`;

export default function ImageEditor({ file, value, vertical, onClose, onSave }: { file: File; value: Edit; vertical?: boolean; onClose: () => void; onSave: (e: Edit) => void }) {
  const { c } = useTheme(); const { isMobile, height } = useLayout();
  const [e, setE] = useState(value);
  const [tab, setTab] = useState<'crop' | 'adjust' | 'filters'>('crop');
  const [src, setSrc] = useState<ImageBitmap | null>(null);
  const [error, setError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; e: Edit } | null>(null);
  const set = (p: Partial<Edit>) => setE((v) => ({ ...v, ...p }));

  useEffect(() => {
    let dead = false; let bmp: ImageBitmap | undefined;
    decode(file).then((b) => { if (dead) b.close(); else { bmp = b; setSrc(b); } }, (x) => !dead && setError(errorMessage(x)));
    return () => { dead = true; bmp?.close(); };
  }, [file]);
  useEffect(() => {
    if (!src) return;
    const id = requestAnimationFrame(() => { if (canvas.current) render(src, e, 1000, canvas.current); });
    return () => cancelAnimationFrame(id);
  }, [src, e]);

  const move = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d || !src) return;
    const box = ev.currentTarget.getBoundingClientRect(); const { rw, rh, cw, ch } = cropOf(src.width, src.height, d.e);
    const at = (from: number, moved: number, room: number) => (room > 1 ? Math.min(1, Math.max(0, from - moved / room)) : from);
    set({ x: at(d.e.x, ((ev.clientX - d.x) / box.width) * cw, rw - cw), y: at(d.e.y, ((ev.clientY - d.y) / box.height) * ch, rh - ch) });
  };
  const nudge = (ev: React.KeyboardEvent) => {
    const by = ({ ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] } as Record<string, number[]>)[ev.key];
    if (!by) return;
    ev.preventDefault(); const k = (v: number) => Math.min(1, Math.max(0, v)); set({ x: k(e.x + by[0]), y: k(e.y + by[1]) });
  };
  const ratios = vertical ? [{ key: '9:16' as const, label: '9:16' }, ...RATIOS] : RATIOS;
  const stageH = isMobile ? Math.min(340, height * 0.42) : Math.min(520, height * 0.6);

  return (
    <Dialog open onClose={onClose} title="Edit photo" width={920} pad={false} footer={
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
        <Button title="Reset" variant="ghost" onPress={() => setE(NO_EDIT)} /><View style={{ flex: 1 }} />
        <Button title="Cancel" variant="secondary" onPress={onClose} /><Button title="Apply" disabled={!src} onPress={() => onSave(e)} />
      </View>}>
      <View style={{ flexDirection: isMobile ? 'column' : 'row' }}>
        <View style={{ flex: isMobile ? undefined : 1, height: stageH, backgroundColor: '#0B0D18', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
          {error ? <T color="#fff" align="center" role="alert">{error}</T> : src ? (
            <canvas ref={canvas} role="img" tabIndex={0} aria-label="Photo preview. Drag, or use the arrow keys, to reposition the crop." onKeyDown={nudge}
              onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); drag.current = { x: ev.clientX, y: ev.clientY, e }; }} onPointerMove={move}
              onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
              style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 8, cursor: 'grab', touchAction: 'none', display: 'block' }} />
          ) : <Spinner />}
        </View>
        <View style={{ width: isMobile ? '100%' : 340 }}>
          <Tabs value={tab} onChange={setTab} tabs={[{ key: 'crop', label: 'Crop' }, { key: 'adjust', label: 'Adjust' }, { key: 'filters', label: 'Filters' }]} />
          <View style={{ padding: 20, gap: 18 }}>
            {tab === 'crop' ? (<>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{ratios.map((r) => <Chip key={r.key} label={r.label} active={e.ratio === r.key} onPress={() => set({ ratio: r.key, x: 0.5, y: 0.5 })} />)}</View>
              <Slider label="Zoom" min={1} max={3} value={e.zoom} onChange={(zoom) => set({ zoom })} format={(v) => `${v.toFixed(1)}x`} />
              <Button title="Rotate" variant="secondary" size="sm" icon={RotateCw} onPress={() => set({ rotate: ((e.rotate + 90) % 360) as Edit['rotate'], x: 0.5, y: 0.5 })} />
              <T size={13} tone="secondary">Drag the photo to choose what stays in the frame.</T>
            </>) : tab === 'adjust' ? (<>
              <Slider label="Brightness" min={0.5} max={1.5} value={e.brightness} onChange={(brightness) => set({ brightness })} format={pct} />
              <Slider label="Contrast" min={0.5} max={1.5} value={e.contrast} onChange={(contrast) => set({ contrast })} format={pct} />
              <Slider label="Saturation" min={0} max={2} value={e.saturation} onChange={(saturation) => set({ saturation })} format={pct} />
            </>) : src ? (
              isMobile
                ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}><Filters src={src} e={e} onPick={(filter) => set({ filter })} /></ScrollView>
                : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}><Filters src={src} e={e} onPick={(filter) => set({ filter })} /></View>
            ) : null}
          </View>
        </View>
      </View>
      {isMobile ? null : <View style={{ height: 1, backgroundColor: c.hairline }} />}
    </Dialog>
  );
}

function Filters({ src, e, onPick }: { src: ImageBitmap; e: Edit; onPick: (f: FilterKey) => void }) {
  const { c } = useTheme();
  return FILTERS.map((f) => (
    <Tap key={f.key} aria-label={`${f.label} filter`} aria-pressed={e.filter === f.key} hover={false} onPress={() => onPick(f.key)} style={{ width: 66, gap: 6, alignItems: 'center' }}>
      <View style={{ width: 66, height: 66, borderRadius: 14, overflow: 'hidden', borderWidth: 2, borderColor: e.filter === f.key ? c.primaryText : 'transparent' }}>
        <Swatch src={src} rotate={e.rotate} filter={f.key} />
      </View>
      <T size={12} weight={e.filter === f.key ? 'bold' : 'medium'} tone={e.filter === f.key ? 'primary' : 'secondary'}>{f.label}</T>
    </Tap>
  ));
}
const Swatch = React.memo(function Swatch({ src, rotate, filter }: { src: ImageBitmap; rotate: Edit['rotate']; filter: FilterKey }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) render(src, { ...NO_EDIT, ratio: '1:1', rotate, filter }, 132, ref.current); }, [src, rotate, filter]);
  return <canvas ref={ref} aria-hidden style={{ width: '100%', height: '100%', display: 'block' }} />;
});
