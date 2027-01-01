export type Ratio = 'original' | '1:1' | '4:5' | '16:9' | '9:16';
export type FilterKey = 'none' | 'vivid' | 'warm' | 'cool' | 'fade' | 'golden' | 'mono' | 'noir';
/** x and y place the crop window: 0 is left or top, 1 is right or bottom. */
export type Edit = { ratio: Ratio; rotate: 0 | 90 | 180 | 270; zoom: number; x: number; y: number; brightness: number; contrast: number; saturation: number; filter: FilterKey };
export const NO_EDIT: Edit = { ratio: 'original', rotate: 0, zoom: 1, x: 0.5, y: 0.5, brightness: 1, contrast: 1, saturation: 1, filter: 'none' };

/** 3 rows of r, g, b, offset. Applied to pixels directly because Safari has no canvas `filter`. */
type M = number[];
const brightness = (b: number): M => [b, 0, 0, 0, 0, b, 0, 0, 0, 0, b, 0];
const contrast = (c: number, lift = 0): M => { const o = 128 * (1 - c) + lift; return [c, 0, 0, o, 0, c, 0, o, 0, 0, c, o]; };
const tint = (r: number, g: number, b: number): M => [r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, 0];
const saturate = (s: number): M => {
  const r = 0.2126 * (1 - s), g = 0.7152 * (1 - s), b = 0.0722 * (1 - s);
  return [r + s, g, b, 0, r, g + s, b, 0, r, g, b + s, 0];
};
const chain = (...ms: M[]): M => ms.reduce((a, b) => {
  const o: M = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(b[r * 4] * a[c] + b[r * 4 + 1] * a[4 + c] + b[r * 4 + 2] * a[8 + c] + (c === 3 ? b[r * 4 + 3] : 0));
  return o;
});
export const FILTERS: { key: FilterKey; label: string; m: M }[] = [
  { key: 'none', label: 'Original', m: brightness(1) },
  { key: 'vivid', label: 'Vivid', m: chain(saturate(1.35), contrast(1.1)) },
  { key: 'warm', label: 'Warm', m: chain(tint(1.08, 1.01, 0.9), saturate(1.08)) },
  { key: 'cool', label: 'Cool', m: chain(tint(0.93, 1, 1.09), contrast(1.04)) },
  { key: 'fade', label: 'Fade', m: chain(saturate(0.8), contrast(0.84, 14)) },
  { key: 'golden', label: 'Golden', m: chain(saturate(0.9), tint(1.13, 1.03, 0.82), contrast(1.05)) },
  { key: 'mono', label: 'Mono', m: saturate(0) },
  { key: 'noir', label: 'Noir', m: chain(saturate(0), contrast(1.35), brightness(0.94)) },
];

const RATIO: Record<Ratio, number | null> = { original: null, '1:1': 1, '4:5': 4 / 5, '16:9': 16 / 9, '9:16': 9 / 16 };

/** Crop window in the pixel space of the rotated photo. */
export function cropOf(w: number, h: number, e: Edit) {
  const rw = e.rotate % 180 ? h : w, rh = e.rotate % 180 ? w : h;
  const ratio = RATIO[e.ratio] ?? rw / rh;
  const cw = Math.min(rw, rh * ratio) / e.zoom, ch = cw / ratio;
  return { rw, rh, cw, ch, ox: e.x * (rw - cw), oy: e.y * (rh - ch) };
}

export function render(src: ImageBitmap, e: Edit, max: number, target = document.createElement('canvas')) {
  const { rw, rh, cw, ch, ox, oy } = cropOf(src.width, src.height, e);
  const s = Math.min(1, max / Math.max(cw, ch));
  target.width = Math.max(1, Math.round(cw * s)); target.height = Math.max(1, Math.round(ch * s));
  const g = target.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, target.width, target.height); // JPEG has no transparency
  g.imageSmoothingQuality = 'high';
  g.save(); g.scale(s, s); g.translate(rw / 2 - ox, rh / 2 - oy); g.rotate((e.rotate * Math.PI) / 180);
  g.drawImage(src, -src.width / 2, -src.height / 2); g.restore();
  if (e.filter !== 'none' || e.brightness !== 1 || e.contrast !== 1 || e.saturation !== 1) {
    const m = chain(FILTERS.find((f) => f.key === e.filter)!.m, brightness(e.brightness), contrast(e.contrast), saturate(e.saturation));
    const img = g.getImageData(0, 0, target.width, target.height); const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gr = d[i + 1], b = d[i + 2];
      d[i] = m[0] * r + m[1] * gr + m[2] * b + m[3]; d[i + 1] = m[4] * r + m[5] * gr + m[6] * b + m[7]; d[i + 2] = m[8] * r + m[9] * gr + m[10] * b + m[11];
    }
    g.putImageData(img, 0, 0);
  }
  return target;
}

export async function decode(file: File): Promise<ImageBitmap> {
  try { return await createImageBitmap(file); } catch { throw new Error('This photo could not be read. Save it as JPEG or PNG and add it again.'); }
}
export const toJpeg = (cv: HTMLCanvasElement, name: string) => new Promise<File>((resolve, reject) =>
  cv.toBlob((b) => (b ? resolve(new File([b], `${name.replace(/\.\w+$/, '')}.jpg`, { type: 'image/jpeg' })) : reject(new Error('This photo could not be prepared. Try a smaller one.'))), 'image/jpeg', 0.9));

/** Every photo is re-encoded, edited or not: it caps the size and strips the location and camera details phones embed. */
export async function exportPhoto(file: File, e: Edit) {
  const src = await decode(file);
  try {
    const cv = render(src, e, 2160);
    return { file: await toJpeg(cv, file.name), width: cv.width, height: cv.height };
  } finally { src.close(); }
}
