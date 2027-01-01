import React from 'react';
import { View } from 'react-native';
import { CircleCheck, CircleX, Clock3, Undo2 } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { T } from '@/ui';
import type { StatusTone } from './lib';

const ICON = { success: CircleCheck, danger: CircleX, warning: Clock3, neutral: Undo2 };
export function StatusPill({ label, tone }: { label: string; tone: StatusTone }) {
  const { c } = useTheme(); const col = tone === 'neutral' ? c.text2 : c[tone]; const I = ICON[tone];
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, height: 26, borderRadius: 26, backgroundColor: `${col}1A` }}><I size={13} color={col} strokeWidth={2.4} /><T size={12.5} weight="semibold" color={col}>{label}</T></View>;
}
