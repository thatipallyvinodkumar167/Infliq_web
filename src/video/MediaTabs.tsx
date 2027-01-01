import React from 'react';
import { View } from 'react-native';
import { Link } from 'expo-router';
import { useTheme } from '@/theme';
import { T } from '@/ui';

/** The "Shorts  Vision" switch from the mobile design. */
export function MediaTabs({ value, overlay }: { value: 'shorts' | 'vision'; overlay?: boolean }) {
  const { c } = useTheme();
  const on = overlay ? '#fff' : c.text; const off = overlay ? 'rgba(255,255,255,0.66)' : c.muted;
  return (
    <View role="navigation" aria-label="Video" style={{ flexDirection: 'row', gap: 18, justifyContent: 'center' }}>
      {(['shorts', 'vision'] as const).map((k) => (
        <Link key={k} href={`/${k}` as any} aria-current={k === value ? 'page' : undefined} style={{ paddingVertical: 8 }}>
          <T size={19} weight={k === value ? 'bold' : 'semibold'} color={k === value ? on : off} style={overlay ? ({ textShadow: '0 1px 6px rgba(0,0,0,0.45)' } as any) : undefined}>{k === 'shorts' ? 'Shorts' : 'Vision'}</T>
        </Link>
      ))}
    </View>
  );
}
