import React from 'react';
import { View } from 'react-native';
import { Check } from 'lucide-react-native';
import { dark, light, useLayout, useTheme, useThemeMode, type Palette, type ThemeMode } from '@/theme';
import { T, Tap } from '@/ui';
import { SettingsPage } from './parts';

const MODES: { key: ThemeMode; label: string; body: string }[] = [
  { key: 'light', label: 'Light', body: 'Bright and clear' }, { key: 'dark', label: 'Dark', body: 'Easier in low light' }, { key: 'system', label: 'System', body: 'Follows your device' },
];
/** A miniature of the real page, drawn with the real palette. */
function Mini({ p, half }: { p: Palette; half?: 'left' | 'right' }) {
  const bar = (w: number | string, o = 1) => <View style={{ width: w as any, height: 5, borderRadius: 5, backgroundColor: p.text, opacity: o }} />;
  return (
    <View aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, left: half === 'right' ? '50%' : 0, right: half === 'left' ? '50%' : 0, overflow: 'hidden', backgroundColor: p.bg }}>
      <View style={{ position: 'absolute', top: 0, bottom: 0, width: half ? '200%' : '100%', left: half === 'right' ? '-100%' : 0, flexDirection: 'row' }}>
        <View style={{ width: '24%', borderRightWidth: 1, borderColor: p.hairline, padding: 10, gap: 9 }}><View style={{ width: 16, height: 16, borderRadius: 6, backgroundColor: p.primary }} />{bar('80%', 0.55)}{bar('62%', 0.25)}{bar('74%', 0.25)}</View>
        <View style={{ flex: 1, padding: 12, gap: 9 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><View style={{ width: 18, height: 18, borderRadius: 18, backgroundColor: p.border }} />{bar('38%', 0.7)}</View>
          <View style={{ flex: 1, borderRadius: 9, backgroundColor: p.elevated }} />
          <View style={{ flexDirection: 'row', gap: 6 }}><View style={{ width: 9, height: 9, borderRadius: 9, backgroundColor: p.like }} />{bar('54%', 0.3)}</View>
        </View>
      </View>
    </View>
  );
}
export default function AppearanceScreen() {
  const { c } = useTheme(); const { isMobile } = useLayout(); const { mode, setMode } = useThemeMode();
  return (
    <SettingsPage title="Appearance" subtitle="Saved in this browser. It applies right away.">
      <View role="radiogroup" aria-label="Theme" style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: 14 } as any}>
        {MODES.map((m) => {
          const on = mode === m.key;
          return (
            <Tap key={m.key} role="radio" aria-checked={on} aria-label={`${m.label}. ${m.body}`} onPress={() => setMode(m.key)} hover={false} style={{ borderRadius: 20, borderWidth: 2, borderColor: on ? c.primaryText : c.hairline, overflow: 'hidden', backgroundColor: c.card }}>
              <View style={{ height: 136, overflow: 'hidden' }}>{m.key === 'system' ? <><Mini p={light} half="left" /><Mini p={dark} half="right" /></> : <Mini p={m.key === 'dark' ? dark : light} />}</View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderTopWidth: 1, borderColor: c.hairline }}>
                <View style={{ flex: 1 }}><T weight="semibold">{m.label}</T><T size={13} tone="secondary">{m.body}</T></View>
                <View style={{ width: 22, height: 22, borderRadius: 22, borderWidth: on ? 0 : 1.5, borderColor: c.border, backgroundColor: on ? c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Check size={14} color="#fff" strokeWidth={3} /> : null}</View>
              </View>
            </Tap>
          );
        })}
      </View>
    </SettingsPage>
  );
}
