import React, { useState } from 'react';

const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const;

/** Blurred, darkened copy of a poster, shown behind media that does not fill its frame. Parent must clip. */
export function Backdrop({ uri, dim = 0.5 }: { uri?: string | null; dim?: number }) {
  return uri ? <div style={{ ...fill, background: '#0B0D18', overflow: 'hidden' }}><img src={uri} alt="" aria-hidden draggable={false} style={{ ...fill, objectFit: 'cover', filter: `blur(28px) brightness(${dim}) saturate(1.2)`, transform: 'scale(1.5)' }} /></div> : null;
}

/** Poster that covers its frame when the shapes are close, and otherwise sits whole over a blurred copy, so vertical clips are never cropped to a sliver. */
export function Poster({ uri, alt, frame, eager, onRatio }: { uri?: string | null; alt: string; frame: number; eager?: boolean; onRatio?: (r: number) => void }) {
  const [ratio, setRatio] = useState<number | null>(null);
  const [bad, setBad] = useState(false);
  if (!uri || bad) return null;
  const contain = ratio !== null && !fits(ratio, frame);
  return (
    <>
      {contain ? <Backdrop uri={uri} /> : null}
      <img
        src={uri} alt={alt} draggable={false} loading={eager ? 'eager' : 'lazy'} decoding="async" fetchPriority={eager ? 'high' : 'auto'}
        onLoad={(e) => { const i = e.currentTarget; if (i.naturalHeight) { const r = i.naturalWidth / i.naturalHeight; setRatio(r); onRatio?.(r); } }} onError={() => setBad(true)}
        style={{ ...fill, objectFit: contain ? 'contain' : 'cover', opacity: ratio === null ? 0 : 1, transition: 'opacity 180ms' }}
      />
    </>
  );
}
/** True when media of this ratio can fill the frame with only a small crop. */
export const fits = (ratio: number, frame: number) => Math.max(ratio / frame, frame / ratio) < 1.28;
