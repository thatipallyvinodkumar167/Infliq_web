import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { create } from 'zustand';
import { font, useTheme } from '@/theme';
import { storage } from '@/lib/storage';

const SCALE = { small: 0.92, medium: 1, large: 1.12, xlarge: 1.25 } as const;
/** Accessibility > Text size. Cached locally so it applies before preferences load. */
export const useTextSize = create<{ size: keyof typeof SCALE; set: (s: keyof typeof SCALE) => void }>((set) => ({
  size: (storage.get('textSize') as keyof typeof SCALE) || 'medium', set: (size) => { storage.set('textSize', size); set({ size }); },
}));

type Props = Omit<TextProps, 'role'> & {
  role?: any; size?: number; weight?: 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold'; color?: string; tone?: 'default' | 'secondary' | 'primary' | 'danger' | 'success'; align?: TextStyle['textAlign']; lh?: number;
};
/** The only text primitive. `size` is in px and follows the user's text-size setting. */
export function T({ size = 15, weight = 'regular', color, tone = 'default', align, lh, style, ...rest }: Props) {
  const { c } = useTheme();
  const k = SCALE[useTextSize((s) => s.size)] ?? 1;
  const tones = { default: c.text, secondary: c.text2, primary: c.primaryText, danger: c.danger, success: c.success };
  return <Text {...rest} style={[{ fontFamily: font[weight], fontSize: size * k, lineHeight: (lh ?? size * (size > 22 ? 1.2 : 1.42)) * k, color: color ?? tones[tone], textAlign: align, letterSpacing: size >= 22 ? -0.4 : 0 }, style]} />;
}
