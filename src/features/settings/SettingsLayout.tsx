import React from 'react';
import { View } from 'react-native';
import { Slot, usePathname, useRouter } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { useAuth } from '@/auth/store';
import { useLayout, useTheme } from '@/theme';
import { Empty, Page, T } from '@/ui';
import { usePreferenceEffects } from './effects';
import { RowsSkeleton } from './parts';
import { isOpen } from './sections';
import { SettingsNav } from './SettingsNav';

export default function SettingsLayout() {
  const { c } = useTheme(); const { isDesktop } = useLayout(); const path = usePathname(); const router = useRouter();
  const status = useAuth((s) => s.status);
  usePreferenceEffects();
  // Phones show the list itself at /settings, which already offers guests the open sections.
  const allowed = isOpen(path) || (path === '/settings' && !isDesktop);
  const content = allowed || status === 'authed' ? <Slot /> : status === 'loading' ? <Page width={640}><RowsSkeleton /></Page> : (
    <Page width={640}><Empty icon={Settings} title="Log in to change these settings" body="They are saved to your account, so they follow you to every device." action={{ label: 'Log in', onPress: () => router.push(`/login?next=${encodeURIComponent(path)}` as any) }} /></Page>
  );
  if (!isDesktop) return content;
  return (
    <View style={{ flexDirection: 'row', flex: 1 }}>
      <View role="navigation" aria-label="Settings" style={{ width: 312, height: '100vh' as any, position: 'sticky' as any, top: 0, borderRightWidth: 1, borderColor: c.hairline, paddingHorizontal: 18, paddingTop: 28, paddingBottom: 24, ...({ overflowY: 'auto', scrollbarWidth: 'thin', scrollbarColor: `${c.border} transparent` } as any) }}>
        <T size={22} weight="bold" style={{ marginBottom: 18, paddingHorizontal: 2 }}>Settings</T>
        <SettingsNav pane />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>{content}</View>
    </View>
  );
}
