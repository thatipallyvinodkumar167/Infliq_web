import React from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Preferences } from '@/api/types';
import { useTheme } from '@/theme';
import { ErrorState, SectionTitle, T, Tap } from '@/ui';
import { useTextSize } from '@/ui/Text';
import { Group, prefsQuery, RowsSkeleton, SettingsPage, ToggleRow, useSetPrefs } from './parts';

type A = Preferences['accessibility'];
const SIZES: [A['textSize'], string, number][] = [['small', 'Small', 15], ['medium', 'Default', 18], ['large', 'Large', 21], ['xlarge', 'Largest', 25]];
export default function AccessibilityScreen() {
  const { c } = useTheme(); const q = useQuery(prefsQuery); const set = useSetPrefs(); const local = useTextSize();
  const p = q.data?.preferences; const a = p?.accessibility;
  const change = (k: keyof A) => (v: boolean) => set.mutate({ accessibility: { [k]: v } });
  // The local store applies it at once. If saving fails, usePreferenceEffects puts the saved size back.
  const size = (textSize: A['textSize']) => { local.set(textSize); set.mutate({ accessibility: { textSize } }); };
  return (
    <SettingsPage title="Accessibility" subtitle="Adjust how INFLIQ looks, moves and plays.">
      {!p || !a ? (q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <RowsSkeleton rows={6} />) : (<>
        <SectionTitle>Text size</SectionTitle>
        <View role="radiogroup" aria-label="Text size" style={{ flexDirection: 'row', gap: 8 }}>
          {SIZES.map(([k, label, px]) => { const on = local.size === k; return (
            <Tap key={k} role="radio" aria-checked={on} aria-label={label} onPress={() => size(k)} style={{ flex: 1, minWidth: 0, height: 84, borderRadius: 16, borderWidth: on ? 2 : 1, borderColor: on ? c.primaryText : c.border, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 }}>
              <T weight="semibold" color={on ? c.primaryText : c.text} style={{ fontSize: px, lineHeight: 32 }}>Aa</T><T color={on ? c.primaryText : c.text2} style={{ fontSize: 12.5, lineHeight: 17 }}>{label}</T>
            </Tap>); })}
        </View>
        <View style={{ marginTop: 12, padding: 18, borderRadius: 18, backgroundColor: c.elevated, gap: 4 }}><T weight="semibold">Preview</T><T tone="secondary">A space for every voice, including yours.</T></View>
        <SectionTitle>Vision</SectionTitle>
        <Group>
          <ToggleRow title="Increase contrast" body="Make text and controls easier to see" value={a.increaseContrast} onChange={change('increaseContrast')} />
          <ToggleRow title="Image descriptions" body="Show descriptions when a post has them" value={a.imageDescriptions} onChange={change('imageDescriptions')} last />
        </Group>
        <SectionTitle>Motion and media</SectionTitle>
        <Group>
          <ToggleRow title="Reduce motion" body="Limit animations and moving effects" value={a.reduceMotion} onChange={change('reduceMotion')} />
          <ToggleRow title="Autoplay videos" body="Play videos as you scroll" value={a.autoplayVideos} onChange={change('autoplayVideos')} />
          <ToggleRow title="Always show captions" body="Turn on captions when a video has them" value={a.showCaptions} onChange={change('showCaptions')} />
          <ToggleRow title="Data saver" body="Use less data for photos and video" value={p.dataSaver} onChange={(dataSaver) => set.mutate({ dataSaver })} last />
        </Group>
        <T size={13} tone="secondary" style={{ marginTop: 12 }}>These are saved to your account and shared with the INFLIQ app.</T>
      </>)}
    </SettingsPage>
  );
}
