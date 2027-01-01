import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { T } from '@/ui';
import { useTheme } from '@/theme';

/** Native range input: keyboard, touch and screen readers work without extra code. */
export function Slider({ label, value, min, max, step = 0.01, onChange, format }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const { c } = useTheme();
  const text = format?.(value);
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row' }}><T size={13.5} weight="medium" style={{ flex: 1 }}>{label}</T>{text ? <T size={13} tone="secondary">{text}</T> : null}</View>
      <input type="range" aria-label={label} aria-valuetext={text} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%', margin: 0, height: 28, accentColor: c.primary, cursor: 'pointer' }} />
    </View>
  );
}
export function useDebounced<V>(v: V, ms = 300) {
  const [d, set] = useState(v);
  useEffect(() => { const t = setTimeout(() => set(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}
export function ProgressBar({ value, color, track }: { value: number; color?: string; track?: string }) {
  const { c } = useTheme();
  return (
    <View role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} style={{ height: 4, borderRadius: 4, backgroundColor: track ?? c.elevated, overflow: 'hidden' }}>
      <View style={{ height: 4, borderRadius: 4, width: `${Math.round(value * 100)}%`, backgroundColor: color ?? c.primary, transitionProperty: 'width', transitionDuration: '200ms' } as any} />
    </View>
  );
}
